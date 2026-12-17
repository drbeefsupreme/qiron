from bisect import bisect_right
from pathlib import Path
import sys
import os
import json
import subprocess
import tempfile

from PIL import Image, ImageSequence

firmware = Path(__file__).resolve().parents[1]
flash = "--flash" in sys.argv
profile = "mathflash" if flash else "teensy41"
build = firmware / f".pio/build/{profile}/films"
library = firmware / f".pio/libdeps/{profile}/AnimatedGIF/src"
with tempfile.TemporaryDirectory() as directory:
    renderer = Path(directory) / "render"
    smartmatrix = firmware / f".pio/libdeps/{profile}/SmartMatrix/src"
    subprocess.run(["cc", "-O2", "-c", *sorted(smartmatrix.glob("Font_*.c"))], cwd=directory, check=True)
    subprocess.run(["c++", "-O2", "-std=c++17", "-D__LINUX__", *(["-DQIRON_FLASH_ONLY"] if flash else []), "-DreadFLASH=readMem", "-I", firmware / "src",
                    "-I", library, "-I", build, "-I", smartmatrix, firmware / "integration/films.cpp",
                    library / "AnimatedGIF.cpp", smartmatrix / "MatrixFont.cpp", smartmatrix / "Layer.cpp",
                    *sorted(Path(directory).glob("*.o")), "-o", renderer], check=True)
    os.environ["RENDER_CARD"] = directory
    card = Path(directory) / "gifs/math"
    card.mkdir(parents=True)

    def draw(ids, times, melt=0, hue=0):
        return subprocess.check_output([renderer, ids, str(melt), str(hue), *map(str, times)])

    names = ["telethon.gif", "dr-crow.gif", "dr-beef.gif", "peter-thiel.gif", "santa.gif", "solid-snake.gif", "daniel.gif", "warren-buffett.gif"]
    bank = json.loads((firmware.parent / "priv/static/math/catalog.json").read_text())
    if flash:
        sys.path.insert(0, str(firmware / "scripts"))
        from flash_pack import pack
        blob, keys, _ = pack(firmware.parent / "priv/static")
        assert blob == (build / "movies.bin").read_bytes()
        bank = [item for item in bank if item["key"] in keys]
        card_ids = set()
        os.environ["RENDER_NO_CARD"] = "1"
    else:
        bank = [item for item in bank if item["group"] != "Shoot"]
        card_ids = {item["id"] for item in bank if "renderer" in item}
    for item in bank:
        if item["id"] in card_ids:
            file = item["key"] + ".gif"
            (card / file).symlink_to(firmware.parent / "priv/static/math" / file)
    original = [(4, "dr-beef.gif")] if flash else list(zip([2,3,4,5,6,18,19,22], names))
    math = [(item["id"], "math/" + item["key"] + ".gif") for item in bank]
    for id, filename in original + math:
        duration = 24000 if id == 2 else 10000
        frames = []
        starts = []
        elapsed = 0
        with Image.open(firmware.parent / f"priv/static/{filename}") as image:
            for frame in ImageSequence.Iterator(image):
                panel = Image.new("RGB", (128, 96))
                portrait = frame.convert("RGBA")
                panel.paste(portrait, ((128 - frame.width) // 2, 0), portrait)
                frames.append(panel.tobytes())
                starts.append(elapsed)
                elapsed += frame.info["duration"]
        if id < 32:
            assert elapsed == duration
        else:
            assert elapsed > 0 and image.size == (128,96)
            duration = elapsed
        samples = sorted(set(starts + [start - 1 for start in starts[1:]] + [duration-1, duration, duration+7231, duration*3+5299]))
        rgb = draw(str(id), samples)
        size = 128 * 96 * 3
        assert len(rgb) == size * len(samples)
        for i, ms in enumerate(samples):
            frame = bisect_right(starts, ms % elapsed) - 1
            assert rgb[i*size:(i+1)*size] == frames[frame], (filename, ms)
        if id in card_ids:
            # Card absent and card with incorrect contents must give the
            # same low-rate backup at the right phase, including wrap.
            for fault in ["RENDER_NO_CARD", "RENDER_BAD_CARD"]:
                os.environ[fault] = "1"
                checks = [0, 399, 400, 1279, 3200, 6399, 6400, 7219]
                backup = draw(str(id), checks)
                for i, ms in enumerate(checks):
                    index = bisect_right(starts, ms % elapsed // 400 * 400) - 1
                    assert backup[i*size:(i+1)*size] == frames[index], (filename, ms, fault)
                del os.environ[fault]
        print(f"{filename}: {len(frames)} frames, {elapsed} ms, all pixels matched")

    if flash:
        stack = [4, *[item["id"] for item in bank[-9:]]]
        composite = Image.new("RGB", (128,96))
        for widget in stack:
            with Image.open(firmware.parent / "priv/static" / dict(original + math)[widget]) as source:
                art = source.convert("RGBA")
                composite.paste(art, ((128-source.width)//2,0), art)
        assert draw(",".join(map(str,stack)),[0,0]) == 2*composite.tobytes()
        print("Flash-only mix and scratch reuse matched")
        sys.exit()

    # More than six full-width films force scratch reuse. Check mixed widths too.
    for stack in [[3,32,66,40,45,97,53,108,42],[32,41,38,70,36,55,82,100,111]]:
        composite = Image.new("RGB",(128,96))
        for widget in stack:
            with Image.open(firmware.parent / "priv/static" / dict(original + math)[widget]) as source:
                art = source.convert("RGBA")
                composite.paste(art,((128-source.width)//2,0),art)
        assert draw(",".join(map(str,stack)),[0,0]) == 2*composite.tobytes()

    stack = "0,3,4,5,6,18,19,22"
    base = Image.new("RGB", (128,96), (14,22,38))
    for filename in names[1:]:
        with Image.open(firmware.parent / "priv/static" / filename) as image:
            portrait = image.convert("RGBA")
            base.paste(portrait,(16,0),portrait)
    assert draw(stack,[0]) == base.tobytes()
    for id, filename in [(18, "solid-snake.gif"), (19, "daniel.gif"), (22, "warren-buffett.gif")]:
        with Image.open(firmware.parent / "priv/static" / filename) as source:
            portrait = source.convert("RGBA")
            assert portrait.size == (96,96) and portrait.getchannel("A").getextrema() == (0,255)
            for below in ["0,8","3,8","18","19"]:
                if below == str(id):
                    continue
                base = Image.frombytes("RGB",(128,96),draw(below,[0]))
                base.paste(portrait,(16,0),portrait)
                assert draw(below+f",{id}",[0]) == base.tobytes()
        assert draw(f"{id},8",[0]) != draw(f"8,{id}",[0])
    assert draw("18,19",[0]) != draw("19,18",[0])
    assert draw("19,22",[0]) != draw("22,19",[0])
    assert draw("3,4",[0]) != draw("4,3",[0])
    graph = Image.frombytes("RGB",(128,96),draw("1",[0]))
    expected = Image.frombytes("RGB",(128,96),draw("3,8",[0]))
    expected.paste(graph,(0,0),graph.convert("L").point(lambda x: 255 if x else 0))
    assert expected.tobytes() == draw("3,8,1",[0]) and expected.tobytes() != graph.tobytes()
    assert draw("0,8,3",[0]) != draw("0,3,8",[0])
    assert draw("8,2",[0]) == draw("2",[0])
    text = draw("8",[500])
    post = draw("8",[500],100,0)
    original = Image.frombytes("RGB",(128,96),text)
    dripping = Image.frombytes("RGB",(128,96),post)
    assert original.getbbox() and dripping.getbbox()[3] > original.getbbox()[3]
    for x in range(128):
        old = [y for y in range(96) if original.getpixel((x,y)) != (0,0,0)]
        new = [y for y in range(96) if dripping.getpixel((x,y)) != (0,0,0)]
        if new:
            delta = new[0] - old[0]
            assert delta >= 0 and new == [y+delta for y in old if y+delta < 96]
    assert draw("8",[500],0,100) != text
    assert draw(stack,[500],100,90) != draw(stack,[500],100,0)
    def image(ids, ms):
        return Image.frombytes("RGB",(128,96),draw(ids,[ms]))
    a, b = image("7",0), image("7",40)
    assert a.getbbox() and a.getbbox()[1] >= 88
    assert a.crop((0,88,127,96)).tobytes() == b.crop((1,88,128,96)).tobytes()
    assert image("1,7",0).crop((0,0,128,88)).tobytes() == image("1",0).crop((0,0,128,88)).tobytes()
    chart = image("1",0)
    banner = image("1,14",0)
    assert banner.crop((0,9,128,96)).tobytes() == chart.crop((0,9,128,96)).tobytes()
    assert {color for _, color in banner.crop((0,0,128,9)).getcolors()} == {(8,13,28),(255,240,168)}
    assert image("14,1",0).tobytes() == banner.tobytes()
    assert image("14",0).crop((1,0,128,9)).tobytes() == image("14",50).crop((0,0,127,9)).tobytes()
    assert image("14",0).tobytes() == image("14",50*(13*5+18)).tobytes()
    assert chart.getbbox() == (3,29,125,74)
    price = image("15",0)
    assert price.getbbox()[1] >= 51 and price.getbbox()[3] <= 75
    assert (254,68,85) in {color for _,color in price.crop((0,52,128,60)).getcolors()}
    assert (248,239,201) in {color for _,color in price.crop((0,61,128,74)).getcolors()}
    interest = image("16",0)
    assert interest.crop((0,88,128,96)).tobytes() == image("7",0).crop((0,88,128,96)).tobytes()
    for long_c, short_c, long_label, short_label in [(5000000,250000000,"50K","2.5M"),
        (0,18446744073709551615,"0","184.4Q"), (99999,101,"999.99","1.01"),
        (99999999,100000000000,"999.9K","1B")]:
        frame = subprocess.check_output([renderer,"16","0","0","0"],env={**os.environ,
            "RENDER_LONG_CENTS":str(long_c),"RENDER_SHORT_CENTS":str(short_c)})
        labels = draw("16",["reference","LONG "+long_label,"SHORT "+short_label])
        assert frame[:128*88*3] == labels
    phone = "TELETHON CALL-IN"
    band = (0,87,128,96)
    call = image("17",0)
    ref = Image.frombytes("RGB",(128,96),draw("17",["caption",phone]))
    first = (0,87,len(phone)*5+18,96)
    assert call.crop(first).tobytes() == ref.crop(first).tobytes()
    custom = "ON AIR ~"
    output = subprocess.check_output([renderer,"17","0","0","0"],env={**os.environ,"RENDER_CALLIN":custom})
    custom_ref = draw("17",["caption",custom])
    strip = (0,87,len(custom)*5+18,96)
    assert Image.frombytes("RGB",(128,96),output).crop(strip).tobytes() == Image.frombytes("RGB",(128,96),custom_ref).crop(strip).tobytes()
    assert call.crop((1,87,128,96)).tobytes() == image("17",50).crop((0,87,127,96)).tobytes()
    assert call.tobytes() == image("17",50*(len(phone)*5+18)).tobytes()
    for ticker in ("7","16"):
        assert image("3,"+ticker+",17",0).crop(band).tobytes() == call.crop(band).tobytes()
        assert image("3,17,"+ticker,0).crop(band).tobytes() == image(ticker,0).crop(band).tobytes()
    assert image("3,17",0).crop((0,0,128,87)).tobytes() == image("3",0).crop((0,0,128,87)).tobytes()
    def render_env(ids, ms, **env):
        return Image.frombytes("RGB",(128,96),subprocess.check_output([renderer,ids,"0","0",str(ms)],env={**os.environ,**env}))
    def lettering(size, x, y, color, text):
        return Image.frombytes("RGB",(128,96),subprocess.check_output([renderer,"8","0","0","text",str(size),str(x),str(y),*map(str,color)],env={**os.environ,"RENDER_TEXT":text}))
    def ink_of(frame, box, color):
        return [frame.getpixel((x,y)) == color for y in range(box[1],box[3]) for x in range(box[0],box[2])]
    def drawn(frame, box):
        return [frame.getpixel((x,y)) != (0,0,0) for y in range(box[1],box[3]) for x in range(box[0],box[2])]
    board = image("20",0)
    assert board.getbbox() == (61,0,128,33)
    assert (255,216,74) in {color for _,color in board.crop((61,0,128,8)).getcolors()}
    assert image("1,20",0).crop((0,0,61,96)).tobytes() == chart.crop((0,0,61,96)).tobytes()
    assert image("20,1",0).crop((61,0,128,33)).tobytes() != board.crop((61,0,128,33)).tobytes()
    mint = (76,241,156)
    for cents, label in [(512345678,"5.1M"),(5000000,"50K"),(99999,"999"),(123456,"1.2K"),(10000000000,"100M"),(18446744073709551615,"184Q")]:
        x = 128 - 5*len(label)
        frame = render_env("20",0,RENDER_LEADER_CENTS=str(cents))
        assert ink_of(frame,(x,9,128,16),mint) == drawn(lettering(5,x,9,mint,label),(x,9,128,16)), label
    assert ink_of(board,(69,17,109,24),(248,239,201)) == drawn(lettering(5,69,17,(1,1,1),"HORSE GI"),(69,17,109,24))
    assert render_env("20",0,RENDER_LEADER_CENTS="").getbbox() == (61,0,128,17)
    assert image("21",0).getbbox() is None
    blood, paper, white, yellow = (110,0,14), (248,239,201), (255,255,255), (255,240,168)
    for ms in [0,150,1500,3999]:
        alert = render_env("3,21",ms,RENDER_ALERT_MS=str(ms))
        portrait = image("3",ms)
        assert alert.crop((0,0,128,26)).tobytes() == portrait.crop((0,0,128,26)).tobytes()
        assert alert.crop((0,76,128,96)).tobytes() == portrait.crop((0,76,128,96)).tobytes()
    assert render_env("21",0,RENDER_ALERT_MS="0").getpixel((5,30)) == paper
    calm = render_env("21",1500,RENDER_ALERT_MS="1500")
    assert calm.getpixel((5,30)) == blood
    assert ink_of(calm,(8,37,120,50),white) == drawn(lettering(8,8,37,(1,1,1),"BABY BLOOD BOB"),(8,37,120,50))
    assert ink_of(calm,(20,51,108,64),yellow) == drawn(lettering(8,20,51,(1,1,1),"GOT WRECKED"),(20,51,108,64))
    assert ink_of(calm,(31,66,96,73),paper) == drawn(lettering(5,31,66,(1,1,1),"LONG 50X -50K"),(31,66,96,73))
    rekt = render_env("21",1500,RENDER_ALERT_MS="1500",RENDER_ALERT_SEQ="8",RENDER_ALERT_NAME="ABCDEFGHIJKLMNOP")
    assert ink_of(rekt,(0,37,128,50),white) == drawn(lettering(8,0,37,(1,1,1),"ABCDEFGHIJKLMNOP"),(0,37,128,50))
    assert ink_of(rekt,(36,51,92,64),yellow) == drawn(lettering(8,36,51,(1,1,1),"IS REKT"),(36,51,92,64))
    print("Verified leaderboard corner, abbreviated balances, name truncation, liquidation banner flash, copy and clipping")
    dense = ",".join(map(str,[*range(20),22]))
    assert image(dense,600).crop((0,0,128,9)).tobytes() == image("14,15,18,19,22",600).crop((0,0,128,9)).tobytes()
    print("Verified portrait stacks, text order, chart, ticker, join banner clipping and wrap, melt and hue")
    def check_fade(events, start=0):
        script = []
        expected = bytearray()
        for elapsed, cmd, values in events:
            now = (start + elapsed) & 0xffffffff
            if cmd == "s":
                script.append(f"s {now} {values[0]} {values[1]}")
            else:
                script.append(f"r {now}")
                expected.append(values is not None)
                if values is not None:
                    expected.extend(draw("8",[now],*values))
        actual = subprocess.check_output([renderer,"8","0","0","fade"],input="\n".join(script).encode())
        assert actual == expected

    moves = [
        (0,"r",None), (0,"s",(100,0)), (0,"r",(0,0)), (3750,"r",(25,0)),
        (7500,"s",(100,80)), (7500,"r",(50,0)), (11250,"r",(75,20)),
        (11250,"s",(0,80)), (11250,"r",(75,20)), (15000,"r",(56.25,40)),
        (15000,"s",(0,80)), (18750,"r",(37.5,60)), (22500,"r",(18.75,80)),
        (26250,"r",(0,80)), (27000,"s",(0,0)), (34500,"r",(0,40)),
        (42000,"r",(0,0)), (42033,"r",None)]
    check_fade(moves)
    check_fade(moves, 0xffffe000)
    print("Verified independent 15-second melt and hue ramps, continuous retargeting, idle restoration and clock wrap")
    if "--bench" in sys.argv:
        for ids, melt, hue in [("3",0,0),("0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,22",100,100)]:
            print(ids, draw(ids,["bench"],melt,hue).decode().strip())

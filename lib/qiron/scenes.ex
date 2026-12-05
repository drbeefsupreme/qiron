defmodule Qiron.Scenes do
  @degen [
    "I PUT MY ENTIRE LIFE SAVINGS, MY WIFE'S BOYFRIEND'S LIFE SAVINGS AND THE DEPOSIT ON OUR STORAGE UNIT INTO 100X LONGS ON DR. CROW'S UNBORN CHILD. BABY BLOOD WAS UP 40% IN THE GREEN ROOM. I WAS ALREADY PICKING OUT A LAMBO. THEN DR. BEEF SUPREME SNEEZED NEAR THE SONOGRAM AND I GOT LIQUIDATED IN 0.3 SECONDS. I AM FINANCIALLY RUINED. I HAVE 4 PISS COIN LEFT AND THEY ARE NOT LIQUID, THEY ARE JUST WET. ANYWAY I REFILLED MY ACCOUNT AND WENT 100X LONG AGAIN. SEE YOU ON THE LEADERBOARD OR BEHIND THE WENDY'S.",
    "OK HEAR ME OUT. BABY BLOOD IS A FINITE RESOURCE. THERE IS ONLY ONE (1) UNBORN CHILD. SUPPLY IS FIXED. DEMAND IS EVERY DEGENERATE IN THIS ROOM. THAT IS LITERALLY TOKENOMICS. I DID THE MATH ON A NAPKIN AND THE NAPKIN SAYS 10,000X. THE ONLY WAY THIS GOES DOWN IS IF THE BABY IS BORN, AND I HAVE BEEN ASSURED BY A DOCTOR (BEEF, SUPREME) THAT BIRTH IS NOT ON THE ROADMAP. ZERO RISK. LITERALLY CAN'T GO TITS UP.",
    "YOU DON'T GET IT. PISS COIN ISN'T A CURRENCY, IT'S A MOVEMENT. FIAT IS A PSYOP TO STOP YOU FROM OWNING BLOOD. EVERY TIME YOU PAY RENT IN DOLLARS A CENTRAL BANKER GETS HIS WINGS. I DON'T HAVE A JOB, I HAVE CONVICTION. I DON'T HAVE A HOUSE, I HAVE A COLD WALLET IN A HOLLOWED-OUT BIBLE. WHEN BABY BLOOD FLIPS THE S&P YOU'LL ALL BE BEGGING ME FOR A DRIP. NEVER SELLING. HODL. HAVE FUN STAYING POOR.",
    "BOOYAH! WELCOME TO THE BLOOD FUTURES LIGHTNING ROUND! CROW'S BABY? BUY BUY BUY! *AIR HORN* PISS COIN? I'VE BEEN POUNDING THE TABLE SINCE THE BREAKFAST BUFFET! THE BEARS ARE NUTS! THEY KNOW NOTHING! DR. BEEF SUPREME RUNS A SOUND EXCHANGE WITH A SOUND YACHT. I WOULD NOT TAKE YOUR MONEY OFF THE EXCHANGE. *EXCHANGE GOES DOWN* I STAND BY EVERYTHING I SAID. *AIR HORN*",
    "APES TOGETHER STRONG. I AM NOT LEAVING. DIAMOND HANDS. MY HANDS ARE SO DIAMOND THE TSA FLAGGED THEM. THE SHORTS HAVE TO COVER EVENTUALLY AND WHEN THEY DO THEY HAVE TO BUY BACK BLOOD AT ANY PRICE. THE BLOOD SQUEEZE HAS NOT BEEN SQUOZE. I READ THE DD. I DID NOT UNDERSTAND THE DD. I JUST LIKE THE BLOOD. THIS IS THE WAY. POSITIONS OR BAN.",
    "...AND THAT'S WHY THE FED IS SECRETLY PRINTING PISS COIN AND WHY I AM 75X SHORT ON A CHILD I HAVE NEVER MET. -- SIR, THIS IS A WENDY'S. -- ONE BABY BLOOD FROSTY THEN. -- SIR. -- PUT IT ON MARGIN.",
    "BEARS: IT IS UNETHICAL TO TRADE FUTURES ON THE BLOOD OF AN UNBORN CHILD. ME, 50X LONG: NUMBER GO UP. BEARS: THE EXCHANGE IS A YACHT IN INTERNATIONAL WATERS. ME: NUMBER GO UP. BEARS: DR. BEEF SUPREME IS NOT A REAL DOCTOR. ME: STONKS ONLY GO UP. BEARS: YOU GOT LIQUIDATED TWENTY MINUTES AGO. ME: GUH.",
    "DAY 1: PUT 500 PISS COIN ON BABY BLOOD. DAY 1, 4 MINUTES LATER: UP 3000%. TOLD MY BOSS TO EAT A WHOLE HAM. DAY 1, 6 MINUTES LATER: DR. CROW SAID THE BABY IS KICKING. KICKING IS BEARISH. DAY 1, 7 MINUTES LATER: CALLED MY BOSS. HE IS STILL EATING THE HAM. HE SAYS NO. WAGMI. NGMI. WHICHEVER ONE IS ME, THAT ONE."
  ]

  @builtins [
    {"intro", "Introduction", %{mode: "intro", widgets: ["intro"]}},
    {"telethon", "Telethon Call-In",
     %{
       mode: "intro",
       widgets: ~w(intro line1 callin),
       lines: %{
         1 =>
           "OUR OPERATORS ARE ALL 100X LONG AND CANNOT COME TO THE PHONE, SO LEAVE US A VOICEMAIL. TONIGHT ONLY: EVERY 50 PISS COIN YOU PLEDGE BUYS DR. CROW'S UNBORN CHILD ONE (1) PRENATAL VITAMIN AND BUYS YOU ONE (1) 100X LONG ON ITS BLOOD. THIS CHRISTMAS, GIVE THE GIFT OF EXPOSURE. NOT A CHARITY. NOT FINANCIAL ADVICE. NOT REGULATED IN ANY JURISDICTION. MERRY CHRISTMAS FROM THE TOO LATE SHOW. +++ "
       },
       speeds: %{1 => 24}
     }},
    {"join", "Join the Game",
     %{
       mode: "blood",
       widgets: ~w(beef join line2 line3 ticker),
       lines: %{2 => "GET IN, LOSER", 3 => "WE'RE TRADING BLOOD"},
       speeds: %{2 => 10, 3 => 18}
     }},
    {"blood", "Blood Futures", %{mode: "blood", widgets: ~w(chart price interest)}},
    {"degen", "Degen Mode",
     %{
       mode: "blood",
       widgets: ~w(chart ticker lineF line1),
       lines: %{1 => Enum.join(@degen, " +++ ") <> " +++ ", 6 => "POSITIONS OR BAN"},
       speeds: %{1 => 30, 6 => 16}
     }},
    {"rekt", "Liquidation Watch",
     %{mode: "blood", widgets: ~w(chart price interest leader rekt)}},
    {"gif", "GIF", %{mode: "gif", widgets: ~w(sd line1 line2 line3 line4 line5 lineF)}},
    {"joker", "Joker: Why So Levered",
     %{
       mode: "gif",
       widgets: ~w(sd line2 line1 line3),
       gif: %{preset: "gifJ", file: "", playing: true},
       lines: %{
         1 =>
           "YOU WANNA KNOW HOW I GOT THESE SCARS? I WENT 100X LONG ON BABY BLOOD AT THE TOP. IS IT JUST ME OR IS IT GETTING CRAZIER OUT THERE? THE ORDER BOOK IS A JOKE AND I'M THE ONLY ONE LAUGHING. ALL IT TAKES IS ONE BAD CANDLE. SOME TRADERS AREN'T LOOKING FOR ANYTHING LOGICAL, LIKE PROFIT. THEY JUST WANT TO WATCH THE CHART BURN. IT'S ONLY PISS COIN. HA HA HA HA HA HA HA HA +++ ",
         2 => "WE LIVE IN A SOCIETY",
         3 => "WHY SO LEVERED?"
       },
       speeds: %{1 => 26, 2 => 8, 3 => 14}
     }},
    {"koyaanisqatsi", "Koyaanisqatsi Doom",
     %{
       mode: "gif",
       widgets: ~w(sd line4 line1),
       gif: %{preset: "gifK", file: "", playing: true},
       lines: %{
         1 =>
           "KO.YAA.NIS.QATSI (FROM THE HOPI LANGUAGE): 1. CRAZY LIFE. 2. LIFE IN TURMOIL. 3. LIFE OUT OF BALANCE. 4. LIFE DISINTEGRATING. 5. A STATE OF LIFE THAT CALLS FOR ANOTHER WAY OF LIVING. 6. 50X LEVERAGE ON THE BLOOD OF AN UNBORN CHILD, SETTLED IN PISS COIN, ON A YACHT. +++ ",
         4 => "KOYAANISQATSI"
       },
       speeds: %{1 => 14, 4 => 8},
       hue: 12
     }},
    {"obama", "Yes We Can Trade Blood",
     %{
       mode: "gif",
       widgets: ~w(sd line2 line3 line1),
       gif: %{preset: "gifO", file: "", playing: true},
       lines: %{
         1 =>
           "MY FELLOW DEGENERATES: THERE IS NOT A LONG AMERICA AND A SHORT AMERICA. THERE IS THE UNITED STATES OF LEVERAGE. THE AUDACITY OF HOPIUM. CHANGE YOU CAN MARGIN. WHEN THEY GO LOW, WE GO 100X HIGH. IF YOU LIKE YOUR POSITION, YOU CAN KEEP YOUR POSITION (UNTIL LIQUIDATION). +++ ",
         2 => "YES WE CAN",
         3 => "TRADE BLOOD"
       },
       speeds: %{1 => 24, 2 => 10, 3 => 12}
     }},
    {"subgenius", "Praise Bob",
     %{
       mode: "gif",
       widgets: ~w(sd line2 line5 line1),
       gif: %{preset: "gifB", file: "", playing: true},
       lines: %{
         1 =>
           "THE CHURCH OF THE SUBGENIUS NOW ACCEPTS PISS COIN. ETERNAL SALVATION OR TRIPLE YOUR MONEY BACK. J.R. \"BOB\" DOBBS WAS LONG BABY BLOOD BEFORE IT WAS COOL. X-DAY IS EXPIRY DAY: THE SAUCERS ONLY PICK UP TRADERS WITH OPEN POSITIONS. THE CONSPIRACY WANTS YOU TO HAVE A SAVINGS ACCOUNT. DEMAND SLACK. BUY THE DIP. PULL THE WOOL OVER YOUR OWN EYES. +++ ",
         2 => "PRAISE \"BOB\"",
         5 => "SLACK SLACK SLACK"
       },
       speeds: %{1 => 24, 2 => 9, 5 => 12}
     }},
    {"hank", "Blood & Blood Accessories",
     %{
       mode: "gif",
       widgets: ~w(sd line2 line3 line1),
       gif: %{preset: "gifH", file: "", playing: true},
       lines: %{
         1 =>
           "I TELL YOU WHAT. THAT BOY AIN'T RIGHT. HE PUT HIS WHOLE 401K INTO 100X SHORTS ON AN UNBORN CHILD AND NOW HE'S LIVING IN THE ALLEY BEHIND THE MEGALO MART. BWAAAH! BLOOD IS A CLEAN-BURNING ASSET, BOBBY. IT'S NOT GAMBLING IF YOU READ THE CANDLES. DANG IT, PEGGY, I SAID FUTURES, NOT FUTURE! +++ ",
         2 => "I SELL BLOOD",
         3 => "AND BLOOD ACCESSORIES"
       },
       speeds: %{1 => 24, 2 => 10, 3 => 16}
     }},
    {"crow", "Dr. Crow", %{mode: "crow", widgets: ["crow"]}},
    {"beef", "Dr. Beef Supreme", %{mode: "beef", widgets: ["beef"]}},
    {"buffett", "Oracle of Omaha",
     %{
       mode: "gif",
       widgets: ~w(buffett lineF line1),
       lines: %{
         1 =>
           "DEAR SHAREHOLDERS OF BERKSHIRE BLOODAWAY: RULE NO. 1, NEVER LOSE PISS COIN. RULE NO. 2, NEVER FORGET RULE NO. 1. BE FEARFUL WHEN OTHERS ARE GREEDY AND GREEDY WHEN OTHERS ARE BLEEDING. ONLY WHEN THE TIDE GOES OUT DO YOU DISCOVER WHO HAS BEEN TRADING 100X NAKED. OUR FAVORITE HOLDING PERIOD IS NINE MONTHS. CHARLIE WOULD HAVE HATED THIS. I BOUGHT THE WHOLE BABY. +++ ",
         6 => "BERKSHIRE BLOODAWAY"
       },
       speeds: %{1 => 22, 6 => 12}
     }},
    {"snake", "Kept You Waiting",
     %{
       mode: "gif",
       widgets: ~w(snake line2 line1),
       lines: %{
         1 =>
           "COLONEL, I'M INSIDE DR. BEEF SUPREME'S OFFSHORE EXCHANGE. THE ORDER BOOK IS GUARDED BY TWO SHORTS AND A CARDBOARD BOX. -- SNAKE, THE BLOOD IS PRICED IN PISS COIN. DON'T LET THE SPREAD SEE YOU. -- WHAT'S A MARGIN CALL? -- SNAKE? SNAKE?! SNAAAAAKE!!! (POSITION LIQUIDATED) +++ ",
         2 => "KEPT YOU WAITING, HUH?"
       },
       speeds: %{1 => 24, 2 => 8}
     }},
    {"peter", "Palantir Prenatal Feed",
     %{
       mode: "gif",
       widgets: ~w(peter lineF line5 line1),
       lines: %{
         1 =>
           "LIVE FETAL TELEMETRY // HEARTBEAT 148 BPM: BULLISH // KICK DETECTED: BUY SIGNAL // SONOGRAM SENTIMENT: EXTREME GREED // COMPETITION IS FOR LOSERS AND SO IS SHORTING // ZERO TO ONE TO 100X // THE SEEING STONE SEES YOUR LIQUIDATION PRICE // ",
         5 => "ALL SEEING",
         6 => "PALANTIR PRENATAL"
       },
       speeds: %{1 => 26, 5 => 10, 6 => 12},
       hue: 30
     }}
  ]

  def builtins, do: @builtins
end

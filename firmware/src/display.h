#pragma once

#include <stdint.h>

namespace display {
enum class Mode : uint8_t { gif, blood, intro, crow, beef };
constexpr uint8_t stackLimit = 23;
#ifdef QIRON_FLASH_ONLY
constexpr uint8_t widgetCount = 128;
bool hasFilm(uint8_t id);
#else
constexpr uint8_t widgetCount = 113;
#endif
struct Stack {
    uint8_t count, ids[stackLimit], melt, hue;
    bool contains(uint8_t id) const {
        for (uint8_t i = 0; i < count; ++i) if (ids[i] == id) return true;
        return false;
    }
};
void setJoin(const char* glyphs);
void setCallin(const char* text);
void setStack(const Stack& stack);
void setQuotes(const uint32_t* cents);
void triggerBurst(uint8_t kind, uint32_t seed);
void setSpliceInterval(uint8_t seconds);
void setFx(uint8_t melt, uint8_t hue);
struct Market {
    uint32_t mark;
    uint64_t longCents, shortCents;
};
void setMarket(const Market& market);
struct Leader { uint64_t cents; char name[17]; };
struct Leaders { uint8_t count; Leader rows[3]; };
void setLeaders(const Leaders& leaders);
struct Alert { uint32_t seq; uint8_t side, leverage; uint64_t lostCents; char name[17]; };
struct Alerts { uint8_t count; Alert items[4]; };
void setAlerts(const Alerts& alerts);
struct Candle { uint32_t open, high, low, close; };
struct Chart {
    uint32_t mark, bullish, bearish;
    Candle candles[24];
    uint8_t count;
};
void begin();
void tick();
void restartFilms();
void text(uint8_t layer, const char* value, int32_t repeats);
void speed(uint8_t layer, uint8_t value);
void brightness(uint8_t value);
void effect(uint8_t method);
void beginTake();
void endTake();
void setMode(Mode mode);
void setChart(const Chart& chart);
void cancelFile();
void preparePreset(uint8_t choice);
void applySource(int folder, const char* path, bool stopped);
bool prepareFile(const char* path);
bool selectFile(const char* path);
}

#pragma once

// All offsets are relative to the movie bank, except Frame::offset which is
// relative to its own GIF. Both tables are aligned and live in flash.
struct FlashEntry {
    uint32_t data, frames;
    uint16_t count, width;
    uint32_t duration, headerSize;
};
struct FlashDirectory {
    char signature[16];
    FlashEntry entries[128];
};
static_assert(sizeof(FlashEntry) == 20 && sizeof(films::Frame) == 16, "Movie table ABI");
static_assert(display::widgetCount <= 128, "Flash directory too small");

extern "C" const uint8_t qyronMovies[];
inline const FlashEntry& entryFor(uint8_t id) {
    return reinterpret_cast<const FlashDirectory*>(qyronMovies)->entries[id];
}
inline int filmSlot(uint8_t id) {
    return id < display::widgetCount && entryFor(id).count ? id : -1;
}
struct FlashLibrary {
    films::Film operator[](int id) const {
        const auto& f = entryFor(id);
        const auto* bytes = qyronMovies;
        return {bytes + f.data, reinterpret_cast<const films::Frame*>(bytes + f.frames),
                f.count, f.width, f.duration, nullptr, static_cast<uint16_t>(f.headerSize)};
    }
};
constexpr FlashLibrary filmLibrary{};

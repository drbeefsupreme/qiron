#pragma once

#include <AnimatedGIF.h>

namespace films {
struct Frame { uint32_t offset, length, end, checksum = 0; };
struct Film {
    const uint8_t* bytes;
    const Frame* frames;
    uint16_t count, width;
    uint32_t duration;
    const char* path = nullptr;
    uint16_t headerSize = 0;
    const Film* backup = nullptr;
};

struct Cache {
    const Frame* frame;
    uint8_t* indices;
    uint8_t palette[256][3];
    int transparent;
};

inline const Frame& frameAt(const Film& film, uint32_t elapsed) {
    uint32_t phase = elapsed % film.duration;
    int lo = 0, hi = film.count - 1;
    while (lo < hi) {
        int mid = (lo + hi) / 2;
        if (phase < film.frames[mid].end) hi = mid;
        else lo = mid + 1;
    }
    return film.frames[lo];
}

class Player {
    AnimatedGIF decoder;
    using Reader = bool (*)(const char*, uint32_t, uint8_t*, uint32_t);
    Reader readCard = nullptr;
    // A single shared frame window, regardless of the number of layers.
    uint8_t window[20480];

    bool readFrame(const Film& film, const Frame& frame) {
        if (!readCard || film.headerSize + frame.length + 1 > sizeof(window)) return false;
        uint8_t* body = window + film.headerSize;
        if (!readCard(film.path, frame.offset, body, frame.length)) return false;
        uint32_t checksum = 2166136261u;
        for (uint32_t i = 0; i < frame.length; ++i) checksum = (checksum ^ body[i]) * 16777619u;
        if (checksum != frame.checksum) return false;

        // Use the matching global palette from flash, never the SD header.
        memcpy(window, film.bytes, film.headerSize);
        body[frame.length] = 0x3b;
        return true;
    }

    static void draw(GIFDRAW* line) {
        auto& cache = *static_cast<Cache*>(line->pUser);
        if (line->y == 0) {
            memcpy(cache.palette, line->pPalette24, sizeof(cache.palette));
            cache.transparent = line->ucHasTransparency ? line->ucTransparent : -1;
        }
        memcpy(cache.indices + line->y * line->iWidth, line->pPixels, line->iWidth);
    }

public:
    void setReader(Reader reader) { readCard = reader; }

    template<class Pixel>
    void overlay(Pixel* pixels, const Film& film, Cache& cache, uint32_t elapsed) {
        const Frame& frame = frameAt(film, elapsed);
        if (cache.frame != &frame) {
            const uint8_t* data;
            uint32_t size;
            if (!film.path && film.headerSize) {
                // Reuse the GIF's global palette without storing it on every frame.
                size = film.headerSize + frame.length + 1;
                if (size > sizeof(window)) return;
                memcpy(window, film.bytes, film.headerSize);
                memcpy(window + film.headerSize, film.bytes + frame.offset, frame.length);
                window[size - 1] = 0x3b;
                data = window;
            } else if (film.path && readFrame(film, frame)) {
                data = window;
                size = film.headerSize + frame.length + 1;
            } else {
                const auto& source = film.path ? *film.backup : film;
                const auto& part = film.path ? frameAt(source, elapsed) : frame;
                data = source.bytes + part.offset;
                size = part.length;
            }
            decoder.begin(GIF_PALETTE_RGB888);
            if (!decoder.open(const_cast<uint8_t*>(data), size, draw)) return;
            if (decoder.playFrame(false, nullptr, &cache) < 0) return;
            cache.frame = &frame;
        }
        const uint8_t* pixel = cache.indices;
        int offset = (128 - film.width) / 2;
        for (int y = 0; y < 96; ++y) {
            Pixel* row = pixels + y*128 + offset;
            for (int x = 0; x < film.width; ++x) {
                int index = *pixel++;
                if (index == cache.transparent) continue;
                const auto* rgb = cache.palette[index];
                row[x] = Pixel{rgb[0], rgb[1], rgb[2]};
            }
        }
    }
};
}

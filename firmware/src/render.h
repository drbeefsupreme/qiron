#pragma once

#include <algorithm>
#include "scenes.h"
#include "films.h"
#include "film_assets.h"
#include "compositor.h"

namespace compositor {
struct FilmCaches {
    // Keep the original one full-width + seven portrait buffer budget.
    // Slots follow visible draw order. A new stack invalidates the layout.
    films::Cache entries[8];
    uint8_t indices[(128 + 7*96)*96];

    void begin() {
        for (auto& entry : entries) entry.frame = nullptr;
    }

    films::Cache& claim(unsigned& count, unsigned& used, unsigned width) {
        // The first slot is always full-width so deeper stacks can reuse it
        // as scratch after its pixels have been copied to the framebuffer.
        unsigned size = (count ? width : 128) * 96;
        if (count >= 8 || used + size > sizeof(indices)) return entries[0];
        auto& entry = entries[count++];
        entry.indices = indices + used;
        used += size;
        return entry;
    }
};

template<class Scroll>
void render(scenes::Surface& background, const display::Stack& stack, Levels levels, const uint32_t* started,
            uint32_t now, const rgb24* sdPixels, const display::Chart& chart, const display::Market& market, const uint32_t* quotes, const char* joinText, const char* callinText,
            const display::Leaders& leaders, const display::Alert* alert, uint32_t alertElapsed,
            films::Player& filmPlayer, FilmCaches& filmCaches, Scroll scroll) {
    background.fillScreen({0,0,0});
    auto* pixels = background.backBuffer();
    unsigned count = 0, used = 0;
    compositor::layers(stack, [&](uint8_t id) {
        int slot = filmSlot(id);
        if (id == 0) std::copy_n(sdPixels, 128 * 96, pixels);
        else if (id == 1) scenes::blood(background, chart);
        else if (slot >= 0) {
            const auto& film = filmLibrary[slot];
            filmPlayer.overlay(pixels, film, filmCaches.claim(count, used, film.width), now-started[id]);
        }
        else if (id == 7) scenes::ticker(background, quotes, now-started[id]);
        else if (id == 14) scenes::banner(background, joinText, now-started[id], 0, {8,13,28});
        else if (id == 15) scenes::price(background, market.mark);
        else if (id == 16) {
            scenes::interest(background, market);
            scenes::ticker(background, quotes, now-started[id]);
        } else if (id == 17) {
            scenes::banner(background, callinText, now-started[id], 87, {0,0,0});
        } else if (id == 20) {
            scenes::leaders(background, leaders);
        } else if (id == 21) {
            if (alert) scenes::liquidation(background, *alert, alertElapsed);
        } else if (id >= 8 && id < 14) scroll(id-8, pixels);
    });
    compositor::effects(pixels, levels.melt, levels.hue, now);
}

template<class Line>
void drawLine(Line& line, rgb24* pixels, int first = 0, int end = 96) {
    for (int y = first; y < end; ++y) line.fillRefreshRow(y, pixels + y*128);
}
}

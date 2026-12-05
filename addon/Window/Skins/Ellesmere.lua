-- claude-in-wow skin, in the manner of EllesmereUI: a warm near-black, white lines
-- barely there, flat boxes, round switches, one accent colour (its teal, or the soft
-- bronze it takes on WoW Forever), PT Sans Narrow with a shadow. Drawn here: nothing
-- of EllesmereUI is needed nor read.

local addonName, ns = ...

local T = ns.Theme

local ACCENT = ns.Game.flavor == "forever" and { 220, 167, 127 } or { 12, 210, 157 }
local LIGHTER = ns.Game.flavor == "forever" and { 236, 196, 166 } or { 90, 230, 190 }

local function Box(frame, _, _, border, layer)
    T.FlatBox(frame, border, layer)
end

T.AddSkin({
    key = "ellesmere", label = "EllesmereUI", order = 30, header = 40, shadow = true,
    fonts = { sans = "ptSans", sansMedium = "ptSans" },
    colors = {
        page = { 18, 15, 12 },
        chrome = { 26, 24, 22, 0.98 },
        field = { 12, 10, 8 },
        bubble = { 12, 10, 8 },
        chip = { 23, 20, 18 },
        text = { 255, 255, 255 },
        title = { 255, 255, 255 },
        heading = ACCENT,
        label = { 190, 188, 185 },
        body = { 238, 236, 233 },
        secondary = { 160, 157, 153 },
        muted = { 125, 122, 118 },
        border = { 255, 255, 255, 0.07 },
        borderStrong = { 255, 255, 255, 0.16 },
        borderHover = { 255, 255, 255, 0.35 },
        hover = { 255, 255, 255, 0.08 },
        clay = ACCENT,
        plan = ACCENT,
        send = ACCENT,
        sendHover = LIGHTER,
        code = LIGHTER,
        accent = ACCENT,
    },
    Box = Box, Switch = T.Pill,
})

-- claude-in-wow skin: the game's look, kept quiet. A dark warm window in a thin
-- metal frame (a dark band between a black and a bronze line), the game's font and
-- gold titles, one-line bronze borders on the boxes, the game's gold light under the
-- mouse, its check boxes and sliders (the templates of the version played), a red
-- button to send.

local addonName, ns = ...

local ipairs = ipairs
local T = ns.Theme

local LIGHT = "Interface\\QuestFrame\\UI-QuestTitleHighlight"

-- Lines of a colour that stays, whatever the box's colours.
local function Tint(lines, color)
    for _, line in ipairs(lines) do line:SetVertexColor(T.Color(color)) end
end

-- The window: its fill, which the opacity fades, in the frame.
local function Window(frame, layer)
    T.FlatBox(frame, false, layer, 3)
    Tint(T.Edges(frame, 0, layer, 3), "frameEdge")
    Tint(T.Edges(frame, 1, layer, 3, 2), "frameBand")
    Tint(T.Edges(frame, 3, layer, 3), "frameLight")
end

-- A row or a tab: the game's gold light, under the mouse or on the one shown.
local function Light(frame, layer)
    local light = frame:CreateTexture(nil, layer, nil, 1)
    light:SetTexture(LIGHT)
    light:SetBlendMode("ADD")
    light:SetAllPoints()
    frame.paintBox = function(_, fill)
        local _, _, _, alpha = T.Color(fill or "none")
        light:SetShown(alpha > 0)
        light:SetAlpha(fill == "field" and 0.8 or 0.4)
    end
end

local function Box(frame, _, _, border, layer, role)
    if role == "window" then return Window(frame, layer) end
    if role == "send" then -- red, edged in gold
        T.FlatBox(frame, true, layer)
        Tint(frame.boxBorder, "sendEdge")
        frame.boxBorder = nil
        return
    end
    if not border then return Light(frame, layer) end
    T.FlatBox(frame, true, layer)
end

-- The game's check box.
local function Switch(switch)
    switch:SetSize(26, 26)
    local function Picture(file, layer)
        local picture = switch:CreateTexture(nil, layer)
        picture:SetTexture("Interface\\Buttons\\UI-CheckBox-" .. file)
        picture:SetAllPoints()
        return picture
    end
    Picture("Up", "BACKGROUND")
    Picture("Highlight", "HIGHLIGHT"):SetBlendMode("ADD")
    local check = Picture("Check", "OVERLAY")
    return function(_, on) check:SetShown(on) end
end

-- The game's slider, where its template is missing.
local function Slider(slider)
    local groove = CreateFrame("Frame", nil, slider)
    groove:SetPoint("TOPLEFT", 0, -6)
    groove:SetPoint("BOTTOMRIGHT", 0, 6)
    groove:SetFrameLevel(slider:GetFrameLevel())
    T.Box(groove, 0, "field", "border")
    local knob = slider:CreateTexture(nil, "OVERLAY")
    knob:SetTexture("Interface\\Buttons\\UI-SliderBar-Button-Horizontal")
    knob:SetSize(32, 32)
    slider:SetThumbTexture(knob)
end

-- The game's thin scroll bar, where the version has it.
local function Thumb(scroll)
    local thumb = CreateFrame("Frame", nil, scroll)
    thumb:SetWidth(8)
    thumb:SetFrameLevel(scroll:GetFrameLevel() + 20)
    local parts = {}
    for index, name in ipairs({ "top", "bottom", "middle" }) do
        local part = thumb:CreateTexture(nil, "ARTWORK")
        local atlas = "minimal-scrollbar-small-thumb-" .. name
        if not part.SetAtlas or not C_Texture or not C_Texture.GetAtlasInfo or not C_Texture.GetAtlasInfo(atlas) then return nil end
        part:SetAtlas(atlas, true)
        parts[index] = part
    end
    parts[1]:SetPoint("TOPLEFT")
    parts[2]:SetPoint("BOTTOMLEFT")
    parts[3]:SetPoint("TOPLEFT", parts[1], "BOTTOMLEFT")
    parts[3]:SetPoint("BOTTOMRIGHT", parts[2], "TOPRIGHT")
    return thumb
end

T.AddSkin({
    key = "forever", label = "Forever", order = 20, header = 38, shadow = true, closeX = -8,
    fonts = { sans = "game", sansMedium = "game" },
    sliderTemplate = "UISliderTemplate",
    colors = {
        page = { 21, 17, 12 },
        chrome = { 28, 22, 15, 0.97 },
        field = { 0, 0, 0, 0.5 },
        bubble = { 0, 0, 0, 0.45 },
        chip = { 36, 28, 18 },
        text = { 242, 236, 220 },
        title = { 255, 209, 0 },
        heading = { 255, 209, 0 },
        label = { 255, 209, 0 },
        body = { 242, 236, 220 },
        secondary = { 214, 204, 180 },
        muted = { 163, 154, 134 },
        border = { 77, 65, 48 },
        borderStrong = { 107, 90, 58 },
        borderHover = { 201, 162, 74 },
        hover = { 255, 209, 0, 0.12 },
        clay = { 255, 209, 0 },
        plan = { 255, 209, 0 },
        send = { 110, 20, 12 },
        sendHover = { 150, 30, 18 },
        sendEdge = { 201, 162, 74 },
        code = { 255, 176, 102 },
        accent = { 51, 148, 255 },
        frameEdge = { 0, 0, 0 },       -- the window's frame: outside,
        frameBand = { 58, 49, 36 },    -- its band,
        frameLight = { 138, 118, 80 }, -- inside
    },
    Box = Box, Switch = Switch, Slider = Slider, Thumb = Thumb,
})

-- claude-in-wow skin, in the manner of ElvUI: flat near-black boxes, a black
-- one-pixel line around, its blue for what is picked, PT Sans Narrow with a shadow.
-- Drawn here: nothing of ElvUI is needed nor read.

local addonName, ns = ...

local T = ns.Theme

local function Box(frame, _, _, border, layer)
    T.FlatBox(frame, border, layer)
end

local function Flat(frame, layer)
    local texture = frame:CreateTexture(nil, layer)
    texture:SetTexture("Interface\\Buttons\\WHITE8X8")
    return texture
end

-- A square check box, filled with the blue when on.
local function Switch(switch)
    switch:SetSize(18, 18)
    T.Box(switch, 0, "field", "border")
    local check = Flat(switch, "ARTWORK")
    check:SetPoint("TOPLEFT", 4, -4)
    check:SetPoint("BOTTOMRIGHT", -4, 4)
    check:SetVertexColor(T.Color("accent"))
    switch:SetScript("OnEnter", function(self) T.PaintBox(self, nil, "borderHover") end)
    switch:SetScript("OnLeave", function(self) T.PaintBox(self, nil, "border") end)
    return function(_, on) check:SetShown(on) end
end

-- A bordered groove, a blue block on it.
local function Slider(slider)
    local groove = CreateFrame("Frame", nil, slider)
    groove:SetPoint("TOPLEFT", 0, -5)
    groove:SetPoint("BOTTOMRIGHT", 0, 5)
    groove:SetFrameLevel(slider:GetFrameLevel())
    T.Box(groove, 0, "field", "border")
    local knob = Flat(slider, "OVERLAY")
    knob:SetVertexColor(T.Color("accent"))
    knob:SetSize(8, 14)
    slider:SetThumbTexture(knob)
end

local function Thumb(scroll)
    local thumb = CreateFrame("Frame", nil, scroll)
    thumb:SetWidth(6)
    thumb:SetFrameLevel(scroll:GetFrameLevel() + 20)
    T.Box(thumb, 0, "accent", "border")
    return thumb
end

T.AddSkin({
    key = "elvui", label = "ElvUI", order = 40, header = 34, headerFill = "chrome", shadow = true,
    fonts = { sans = "ptSans", sansMedium = "ptSans" },
    colors = {
        page = { 26, 26, 26 },     -- ElvUI's backdrop
        chrome = { 14, 14, 14 },   -- its darker one
        field = { 14, 14, 14 },
        bubble = { 14, 14, 14 },
        chip = { 14, 14, 14 },
        text = { 255, 255, 255 },
        title = { 255, 255, 255 },
        heading = { 23, 132, 209 },
        label = { 230, 230, 230 },
        body = { 235, 235, 235 },
        secondary = { 200, 200, 200 },
        muted = { 150, 150, 150 },
        border = { 0, 0, 0 },
        borderStrong = { 0, 0, 0 },
        borderHover = { 23, 132, 209 },
        hover = { 23, 132, 209, 0.25 },
        clay = { 23, 132, 209 },
        plan = { 230, 126, 34 },
        send = { 23, 132, 209 },
        sendHover = { 64, 160, 230 },
        code = { 120, 190, 240 },
        accent = { 23, 132, 209 }, -- its blue
    },
    Box = Box, Switch = Switch, Slider = Slider, Thumb = Thumb,
})

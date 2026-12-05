-- claude-in-wow: its settings, in the Claude window behind the gear at its
-- top (ClaudeWindow.lua), and nowhere else: no entry in the game's AddOns
-- settings. A tab on the left for each category, and in it its modules
-- (Core\Modules.lua): a module's name and switch, then its own settings, dimmed
-- while it is off. Nothing here knows a module: each declares itself.

local addonName, ns = ...

local ceil, floor, ipairs, max = math.ceil, math.floor, ipairs, math.max
local L, T = ns.L, ns.Theme

local TABS = 128   -- the tabs' column
local PAD = 20
local INDENT = 14  -- a module's settings under its name
local NARROW = 330 -- under this, a menu or a slider goes under its text
local CARD, CARD_GAP, PICTURE = 96, 10, 54 -- a card's width, between two, its picture's height

----------------------------------------------------------------------
-- Rows
----------------------------------------------------------------------

-- The choices as cards, under the setting's text: a small picture each
-- (entry.cards(picture, value) draws it), its name under it, the one picked edged
-- in the accent. A click picks it.
local function Cards(parent, entry)
    local strip = CreateFrame("Frame", nil, parent)
    strip.cards = {}
    local height = PICTURE + 12 + 20
    for index, choice in ipairs(entry.choices()) do
        local card = CreateFrame("Button", nil, strip)
        card.value = choice.value
        card:SetSize(CARD, height)
        T.Box(card, 6, "chrome", "border")
        card.picture = CreateFrame("Frame", nil, card)
        card.picture:SetPoint("TOPLEFT", 6, -6)
        card.picture:SetPoint("TOPRIGHT", -6, -6)
        card.picture:SetHeight(PICTURE)
        entry.cards(card.picture, choice.value)
        card.name = T.Text(card, "sans", 12, "muted")
        card.name:SetWordWrap(false)
        card.name:SetJustifyH("CENTER")
        card.name:SetPoint("BOTTOMLEFT", 4, 7)
        card.name:SetPoint("BOTTOMRIGHT", -4, 7)
        card.name:SetText(choice.label)
        card:SetScript("OnClick", function(self)
            ns.SetOption(entry.key, self.value)
            strip:Mark()
        end)
        card:SetScript("OnEnter", function(self) if not self.on then T.PaintBox(self, nil, "borderHover") end end)
        card:SetScript("OnLeave", function(self) if not self.on then T.PaintBox(self, nil, "border") end end)
        strip.cards[index] = card
    end

    function strip:Mark()
        for _, card in ipairs(self.cards) do
            card.on = ns.db.options[entry.key] == card.value
            T.PaintBox(card, nil, card.on and "accent" or "border")
            card.name:SetTextColor(T.Color(card.on and "title" or "muted"))
        end
    end

    -- As many in a line as the width holds: its height.
    function strip:Layout(width)
        local across = max(1, floor((width + CARD_GAP) / (CARD + CARD_GAP)))
        for index, card in ipairs(self.cards) do
            card:ClearAllPoints()
            card:SetPoint("TOPLEFT", (index - 1) % across * (CARD + CARD_GAP), -floor((index - 1) / across) * (height + CARD_GAP))
        end
        local lines = ceil(#self.cards / across)
        self:SetSize(width, lines * height + (lines - 1) * CARD_GAP)
        self:Mark()
        return lines * height + (lines - 1) * CARD_GAP
    end
    return strip
end

-- A name, a word on it, and on the right a switch, a menu or a slider.
local function Row(parent, entry, isModule)
    local row = CreateFrame("Frame", nil, parent)
    row.option = entry
    row.label = T.Text(row, "sansMedium", isModule and 14 or 13, "text")
    row.label:SetText(L[isModule and entry.title or entry.label])
    row.tip = T.Text(row, "sans", 12, "muted")
    if isModule and entry.fixed then
        row.control = nil
    elseif entry.cards then
        row.cards = Cards(row, entry)
    elseif entry.choices then
        row.picker = T.Picker(row, function(self) ns.ToggleMenu(self, ns.ChoiceEntries(entry.key)) end, true)
        row.picker.menuRight = true
        row.control = row.picker
    elseif entry.slider then
        row.slider = T.Slider(row, entry.slider[1], entry.slider[2], entry.slider[3], function(value) ns.SetOption(entry.key, value) end, entry.slider[4])
        row.control = row.slider
    else
        -- a limit is ticked when what it limits is off
        row.switch = T.Switch(row, function(on)
            if entry.limit then on = not on end
            ns.SetOption(entry.key, on)
        end)
        row.control = row.switch
    end

    -- Lays it out and reads the setting again: its height.
    function row:Refresh(width)
        local warning = entry.warning and entry.warning()
        self.tip:SetText(warning or entry.tip and L[entry.tip] or "")
        self.tip:SetTextColor(T.Color(warning and "clay" or "muted"))
        if self.picker then
            self.picker:SetLabel(ns.ChoiceLabel(entry.key))
        elseif self.slider then
            self.slider:SetAmount(ns.db.options[entry.key])
        elseif self.switch then
            local on = ns.db.options[entry.key]
            self.switch:SetChecked(entry.limit and not on or not entry.limit and on)
        end
        local taken = self.control and (self.control:GetWidth() or 36) + (self.slider and 60 or 16) or 0
        local below = self.control and not self.switch and width < NARROW
        local room = below and width or width - taken
        self.label:SetWidth(room)
        self.tip:SetWidth(room)
        self.label:ClearAllPoints()
        self.label:SetPoint("TOPLEFT")
        self.tip:ClearAllPoints()
        self.tip:SetPoint("TOPLEFT", self.label, "BOTTOMLEFT", 0, -4)
        local height = (self.label:GetStringHeight() or 13) + 4 + (self.tip:GetText() ~= "" and self.tip:GetStringHeight() or 0)
        if self.control then
            self.control:ClearAllPoints()
            if below then
                self.control:SetPoint("TOPLEFT", self, "TOPLEFT", self.slider and 50 or 0, -height - 8)
                height = height + 8 + (self.control:GetHeight() or 28)
            else
                self.control:SetPoint("TOPRIGHT", 0, 0)
            end
        end
        if self.cards then
            self.cards:ClearAllPoints()
            self.cards:SetPoint("TOPLEFT", self, "TOPLEFT", 0, -height - 10)
            height = height + 10 + self.cards:Layout(width)
        end
        self:SetSize(width, height)
        return height
    end
    return row
end

----------------------------------------------------------------------
-- A category
----------------------------------------------------------------------

local function View(parent, category)
    local view = CreateFrame("Frame", nil, parent)
    view:SetPoint("TOPLEFT")
    view.title = T.Text(view, "sansMedium", 19, "text")
    view.title:SetWordWrap(false)
    view.title:SetText(L[category.title])
    view.modules = {}
    for index, module in ipairs(ns.ModulesOf(category.key)) do
        local built = { module = module, rows = {}, head = Row(view, module, true), line = T.Line(view) }
        built.line:SetHeight(1)
        local before = view.modules[index - 1]
        built.first = not module.group or not before or before.module.group ~= module.group
        if module.group and built.first then
            built.group = T.Text(view, "sansMedium", 15, "title")
            built.group:SetWordWrap(false)
            built.group:SetText(L[module.group])
        end
        for at, setting in ipairs(module.settings or {}) do built.rows[at] = Row(view, setting) end
        built.custom = module.custom and module.custom(view)
        view.modules[index] = built
    end

    -- Lays it out at a width: its height.
    function view:Layout(full)
        local width, y = full - 2 * PAD, -PAD
        self.title:ClearAllPoints()
        self.title:SetPoint("TOPLEFT", PAD, y)
        y = y - (self.title:GetStringHeight() or 22) - 18
        local function Place(frame, indent, height, gap)
            frame:ClearAllPoints()
            frame:SetPoint("TOPLEFT", PAD + indent, y)
            y = y - height - gap
        end
        for index, built in ipairs(self.modules) do
            local parted = index > 1 and built.first
            built.line:SetShown(parted)
            if parted then
                built.line:ClearAllPoints()
                built.line:SetPoint("TOPLEFT", PAD, y)
                built.line:SetWidth(width)
                y = y - 15
            end
            if built.group then Place(built.group, 0, built.group:GetStringHeight() or 16, 14) end
            local on = built.module.fixed or built.module.limit or ns.On(built.module.key)
            Place(built.head, 0, built.head:Refresh(width), #built.rows > 0 and 12 or 14)
            for _, row in ipairs(built.rows) do
                row:SetAlpha(on and 1 or 0.4)
                Place(row, INDENT, row:Refresh(width - INDENT), 12)
            end
            if built.custom then Place(built.custom, INDENT, built.custom:Refresh(width - INDENT), 14) end
        end
        self:SetSize(full, -y + PAD)
        return -y + PAD
    end
    return view
end

----------------------------------------------------------------------
-- The page
----------------------------------------------------------------------

local function TabButton(page, category, index)
    local tab = CreateFrame("Button", nil, page)
    tab.category = category.key
    tab:SetSize(TABS - 16, 32)
    tab:SetPoint("TOPLEFT", 10, -14 - (index - 1) * 36)
    T.Box(tab, 8, "none")
    tab.label = T.Text(tab, "sans", 13, "secondary")
    tab.label:SetWordWrap(false)
    tab.label:SetPoint("LEFT", 12, 0)
    tab.label:SetText(L[category.title])
    tab:SetScript("OnEnter", function(self) if not self.active then T.PaintBox(self, "hover") end end)
    tab:SetScript("OnLeave", function(self) if not self.active then T.PaintBox(self, "none") end end)
    tab:SetScript("OnClick", function() page:ShowTab(category.key) end)
    return tab
end

-- The settings page, filling parent; page:Refresh() lays it out and reads the
-- settings again.
function ns.BuildSettings(parent)
    local page = CreateFrame("Frame", nil, parent)
    page:SetAllPoints()
    local categories, tabs, views = ns.Categories(), {}, {}
    for index, category in ipairs(categories) do tabs[index] = TabButton(page, category, index) end
    local divider = T.Line(page)
    divider:SetWidth(1)
    divider:SetPoint("TOPLEFT", TABS, 0)
    divider:SetPoint("BOTTOMLEFT", TABS, 0)
    local scroll = T.Scroll(page)
    scroll:SetPoint("TOPLEFT", TABS + 1, 0)
    scroll:SetPoint("BOTTOMRIGHT")

    function page:ShowTab(key)
        ns.db.settingsTab = key
        scroll:SetVerticalScroll(0)
        ns.RenderClaude()
    end

    function page:Refresh()
        local current = categories[1]
        for _, category in ipairs(categories) do
            if category.key == ns.db.settingsTab then current = category end
        end
        for _, tab in ipairs(tabs) do
            tab.active = tab.category == current.key
            T.PaintBox(tab, tab.active and "field" or "none")
            tab.label:SetTextColor(T.Color(tab.active and "text" or "secondary"))
        end
        views[current.key] = views[current.key] or View(scroll.content, current)
        for _, category in ipairs(categories) do
            if views[category.key] then views[category.key]:SetShown(category == current) end
        end
        local width = max(scroll:GetWidth() or 0, 200)
        scroll.content:SetSize(width, views[current.key]:Layout(width))
        scroll:To(scroll:GetVerticalScroll() or 0)
    end
    return page
end

-- The settings, on a tab when given (its category's key); also a right-click or
-- Shift+click on the button that opens the window.
function ns.OpenOptions(tab)
    if tab then ns.db.settingsTab = tab end
    ns.OpenClaude("settings")
end

----------------------------------------------------------------------
-- About
----------------------------------------------------------------------

ns.OnLanguage(function() L.ABOUT = L.ABOUT:format(C_AddOns.GetAddOnMetadata(addonName, "Version") or "") end)
ns.Module({ key = "about", category = "about", order = 10, fixed = true, title = "ABOUT", tip = "SILENT_MODE_TIP" })
ns.Module({ key = "unofficial", category = "about", order = 20, fixed = true, title = "UNOFFICIAL", tip = "UNOFFICIAL_TIP" })

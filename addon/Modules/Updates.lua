-- claude-in-wow module: updates, and what is new. The plugin looks for them (updates.mjs)
-- and tells the game: at each login or reload in an addon it makes (claude-in-wow_News),
-- and as the answer to a request. The two versions by the title then say it; a click on them opens
-- the settings' tab, where what is new is, with "Update". The request goes in a photo,
-- as a question does, but Claude is not asked. The addon itself is updated by CurseForge,
-- or by the plugin from GitHub, as the player chose: then once the game is closed.

local addonName, ns = ...

local concat, format, gmatch, ipairs, match, max, time, tonumber =
    table.concat, string.format, string.gmatch, ipairs, string.match, math.max, time, tonumber
local L, T = ns.L, ns.Theme

local NEWS = addonName .. "_News"

ns.Category({ key = "updates", title = "TAB_UPDATES", order = 68 })

local asked -- what the last request of this session came to: "sending", "asked", "lost"

local function Version()
    return C_AddOns.GetAddOnMetadata(addonName, "Version") or ""
end

-- The plugin's version, the last one heard: every answer tells it (v=), and its news.
function ns.NotePluginVersion(version)
    if match(version or "", "^[%d%.]+$") then ns.db.pluginVersion = version end
end

local function PluginVersion()
    return ns.db.pluginVersion
end

-- Whether a version comes after another.
local function Newer(a, b)
    local x, y = {}, {}
    for part in gmatch(a or "", "%d+") do x[#x + 1] = tonumber(part) end
    for part in gmatch(b or "", "%d+") do y[#y + 1] = tonumber(part) end
    for index = 1, max(#x, #y) do
        if (x[index] or 0) ~= (y[index] or 0) then return (x[index] or 0) > (y[index] or 0) end
    end
    return false
end

-- What the plugin told, read and kept; nil for another text.
function ns.TakeUpdate(text)
    if not match(text or "", "^%s*%[claude%-in%-wow update%]") then return nil end
    local told = { at = time(), notes = {} }
    for name, value in gmatch(text, "([%w%.]+)=([^\n\r]+)") do
        local code = match(name, "^notes%.(%a+)$")
        if code then
            told.notes[code] = told.notes[code] or {}
            told.notes[code][#told.notes[code] + 1] = value
        else
            told[name] = value
        end
    end
    ns.db.update = told
    -- news left by an older plugin does not take back the version its answers told
    if not Newer(PluginVersion(), told.pluginNow) then ns.NotePluginVersion(told.pluginNow) end
    return told
end

-- The versions out that are not here: the addon's, the plugin's.
local function Out()
    local told = ns.db.update
    if not told then return nil, nil end
    local addon = Newer(told.addon, Version()) and told.addon or nil
    local plugin = Newer(told.plugin, PluginVersion() or told.pluginNow) and told.pluginState ~= "done" and told.plugin or nil
    return addon, plugin
end

-- Whether there is something left to ask for (an addon that waits for the game to be
-- closed is asked for already).
function ns.UpdateDue()
    local addon, plugin = Out()
    if addon and ns.db.update.waits == addon then addon = nil end
    return addon or plugin
end

function ns.OpenUpdates()
    ns.OpenOptions("updates")
end

local function Refresh()
    ns.RenderClaude()
end

-- Asks the plugin to look, or to update.
function ns.AskUpdate(check)
    if asked == "sending" or asked == "asked" then return end
    local question = {
        id = time(), kind = "update", text = "update", at = time(), sentAt = time(),
        options = { slots = ns.WantedSlots() }, update = { check = check or nil, from = ns.db.options.updateFrom },
    }
    ns.TakeChannel(question)
    if not question.slot then -- nowhere to answer: the next reload frees some
        asked = "lost"
        return Refresh()
    end
    asked = "sending"
    if not ns.TakePhoto(question, function(ok)
        asked = ok and "asked" or nil
        if ok then
            question.sentAt = time()
            ns.WatchReply(question, function(text)
                asked = not ns.TakeUpdate(text) and "lost" or nil
                Refresh()
            end)
        end
        Refresh()
    end) then
        asked = nil
    end
    Refresh()
end

----------------------------------------------------------------------
-- The tab
----------------------------------------------------------------------

-- What is there to say, in lines.
local function Status()
    local told, lines = ns.db.update, {}
    local addon, plugin = Out()
    if asked == "lost" then
        lines[1] = L.UPDATE_LOST
        lines[2] = L.UPDATE_BY_HAND -- without the silent mode, how to do it
    elseif asked then
        lines[1] = L.UPDATE_SENDING
    elseif not told then
        lines[1] = L.UPDATE_UNKNOWN
    elseif told.checked == "failed" then
        lines[1] = L.UPDATE_FAILED
    elseif told.checked == "none" then
        lines[1] = L.UPDATE_NOWHERE
    elseif not addon and not plugin then
        lines[1] = L.UPDATE_NONE
    end
    if addon then lines[#lines + 1] = format(L.UPDATE_ADDON, Version(), addon) end
    if plugin then lines[#lines + 1] = format(L.UPDATE_PLUGIN, PluginVersion() or "?", plugin) end
    if told and not asked then
        if told.waits and addon == told.waits then
            lines[#lines + 1] = L.UPDATE_ADDON_READY
        elseif addon and L["UPDATE_ADDON_" .. (told.addonState or ""):upper()] then
            lines[#lines + 1] = L["UPDATE_ADDON_" .. told.addonState:upper()]
        end
        if told.pluginState and L["UPDATE_PLUGIN_" .. told.pluginState:upper()] then lines[#lines + 1] = L["UPDATE_PLUGIN_" .. told.pluginState:upper()] end
    end
    return concat(lines, "\n"), (addon or plugin) and "text" or "secondary"
end

-- How to get each version out by hand, and its page: the one the plugin told (the release's),
-- else the project's.
local BY_HAND = {
    { part = "addon", how = "UPDATE_ADDON_HOW", label = "CurseForge", field = "curseforge",
        site = "^https://www%.curseforge%.com/[%w%-/]+$", page = "https://www.curseforge.com/wow/addons/claude-in-wow" },
    { part = "plugin", how = "UPDATE_PLUGIN_HOW", label = "GitHub", field = "github",
        site = "^https://github%.com/[%w%-%./]+$", page = "https://github.com/tomlrd/claude-in-wow/releases/latest" },
}

local function PageOf(link)
    local told = ns.db.update and ns.db.update[link.field] or ""
    return match(told, link.site) and told or link.page
end

-- A list of lines by version: "= 1.0.0" starts a version, the lines under it what it
-- brought. { { version, lines }, ... }, the newest first.
local function Versions(list)
    local versions = {}
    for _, line in ipairs(list) do
        local version = match(line, "^= (.+)$")
        if version then
            versions[#versions + 1] = { version = version, lines = {} }
        elseif versions[#versions] then
            local lines = versions[#versions].lines
            lines[#lines + 1] = "\226\128\162 " .. ns.PlainText(line)
        end
    end
    return versions
end

local picked -- the version whose news is shown; the newest when none

local function Page(parent)
    local frame = CreateFrame("Frame", nil, parent)
    frame.status = T.Text(frame, "sans", 13, "text")
    frame.update = T.Chip(frame, "ArrowUp", L.UPDATE, function() ns.AskUpdate() end, true)
    frame.check = T.Chip(frame, "Check", L.UPDATE_CHECK, function() ns.AskUpdate(true) end)
    -- one version's news at a time, the others in a menu
    frame.version = T.Picker(frame, function(self)
        local entries = {}
        for index, each in ipairs(frame.versions) do
            entries[index] = {
                icon = each == frame.shown and "Check" or nil, label = each.version,
                run = function() picked = each.version; ns.RenderClaude() end,
            }
        end
        ns.ToggleMenu(self, entries)
    end, true)
    frame.news = T.Text(frame, "sans", 13, "secondary")
    for _, link in ipairs(BY_HAND) do
        frame[link.part] = { how = T.Text(frame, "sans", 12, "secondary"), pill = T.LinkPill(frame) }
    end
    function frame:Refresh(width)
        local text, color = Status()
        self.status:SetText(text)
        self.status:SetTextColor(T.Color(color))
        self.status:SetWidth(width)
        self.status:ClearAllPoints()
        self.status:SetPoint("TOPLEFT")
        local y = (self.status:GetStringHeight() or 13) + 12
        -- each version out: how to get it by hand, and its page to copy
        local out = { Out() }
        for index, link in ipairs(BY_HAND) do
            local shown = out[index] ~= nil and not (link.part == "addon" and ns.db.update.waits == out[index])
            local how, pill = self[link.part].how, self[link.part].pill
            how:SetShown(shown)
            pill:SetShown(shown)
            if shown then
                how:SetText(L[link.how])
                how:SetWidth(width)
                how:ClearAllPoints()
                how:SetPoint("TOPLEFT", 0, -y)
                y = y + (how:GetStringHeight() or 12) + 6
                pill:SetSource({ label = link.label, url = PageOf(link) })
                pill:ClearAllPoints()
                pill:SetPoint("TOPLEFT", 0, -y)
                y = y + 20 + 14
            end
        end
        local due = ns.UpdateDue() and not (asked == "sending" or asked == "asked")
        self.update:SetShown(due and true or false)
        self.check:SetShown(not due)
        local chip = due and self.update or self.check
        chip:ClearAllPoints()
        chip:SetPoint("TOPLEFT", 0, -y)
        y = y + 28 + 18
        local list = {}
        local addon = Out()
        if addon then
            local notes = ns.db.update.notes
            list[1] = "= " .. addon
            for _, line in ipairs(notes[ns.Language()] or notes.enUS or {}) do list[#list + 1] = line end
        end
        for _, line in ipairs(L.CHANGES) do list[#list + 1] = line end
        self.versions = Versions(list)
        self.shown = self.versions[1]
        for _, each in ipairs(self.versions) do if each.version == picked then self.shown = each end end
        self.version:SetShown(self.shown ~= nil)
        if not self.shown then
            self:SetSize(width, y - 18)
            self.news:SetText("")
            return y - 18
        end
        self.version:SetLabel(self.shown.version)
        self.version:ClearAllPoints()
        self.version:SetPoint("TOPLEFT", 0, -y)
        y = y + 28 + 12
        self.news:SetText(concat(self.shown.lines, "\n"))
        self.news:SetWidth(width)
        self.news:ClearAllPoints()
        self.news:SetPoint("TOPLEFT", 0, -y)
        y = y + (self.news:GetStringHeight() or 13)
        self:SetSize(width, y)
        return y
    end
    return frame
end

local function Modes()
    return { { value = "notify", label = L.UPDATES_NOTIFY }, { value = "auto", label = L.UPDATES_AUTO } }
end

local function Places()
    return { { value = "curseforge", label = "CurseForge" }, { value = "github", label = "GitHub" } }
end

ns.Module({
    key = "update", category = "updates", order = 10, fixed = true, title = "UPDATES", tip = "UPDATES_TIP",
    settings = {
        { key = "updates", label = "UPDATES_MODE", tip = "UPDATES_MODE_TIP", default = "notify", choices = Modes },
        { key = "updateFrom", label = "UPDATE_FROM", tip = "UPDATE_FROM_TIP", default = "curseforge", choices = Places },
    },
    custom = Page,
})

----------------------------------------------------------------------
-- The versions by the title
----------------------------------------------------------------------

-- The addon's version and the plugin's on one line, each lit with the one out after it
-- ("1.0.1 > 1.0.2"), and the tooltip.
function ns.VersionLine()
    local addon, plugin = Out()
    local function Part(label, here, out)
        if not out then return format(label, here) end
        return T.Code("clay") .. format(label, here) .. " \226\128\186 " .. out .. "|r"
    end
    local tip = Status()
    if not PluginVersion() then tip = tip .. "\n" .. L.PLUGIN_UNKNOWN end
    return Part(L.VERSION_ADDON, Version(), addon) .. "  \194\183  " .. Part(L.VERSION_PLUGIN, PluginVersion() or "?", plugin),
        tip .. "\n" .. L.UPDATE_BADGE_TIP
end

local events = CreateFrame("Frame")
events:RegisterEvent("PLAYER_LOGIN")
events:SetScript("OnEvent", function()
    local told = ns.ReadAddon(NEWS)
    if told then
        ns.TakeUpdate(told)
        ns.RenderClaude()
    end
end)

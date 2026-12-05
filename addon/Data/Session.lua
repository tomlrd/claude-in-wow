-- claude-in-wow: the evening so far, for "what did I do tonight?". From the login (not a
-- /reload): the time, the money, the level and the XP then, and since, the XP gained, the
-- quests turned in, the deaths and the zones gone through. Kept in the saved data, so a
-- /reload goes on with it, and sent in every photo.
--   ns.char.session = { start, money, level, xp (gained), quests = { { id, title } },
--                       turnedIn, deaths, zones = { name } }

local addonName, ns = ...

local Clean = ns.Clean
local ipairs, time, tremove = ipairs, time, table.remove

local MAX_QUESTS = 40 -- named; the count goes on
local MAX_ZONES = 20

local xp, xpMax, level -- the last seen, for what is gained

local function Seen()
    xp, xpMax, level = Clean(UnitXP("player")) or 0, Clean(UnitXPMax("player")) or 0, UnitLevel("player")
end

local function Start()
    ns.char.session = {
        start = time(), money = GetMoney(), level = UnitLevel("player"), xp = 0,
        quests = {}, turnedIn = 0, deaths = 0, zones = {},
    }
end

local function Zone()
    local session, name = ns.char and ns.char.session, GetRealZoneText()
    if not session or not name or name == "" then return end
    for _, zone in ipairs(session.zones) do
        if zone == name then return end
    end
    session.zones[#session.zones + 1] = name
    if #session.zones > MAX_ZONES then tremove(session.zones, 1) end
end

local frame = CreateFrame("Frame")
frame:RegisterEvent("PLAYER_ENTERING_WORLD")
frame:RegisterEvent("PLAYER_XP_UPDATE")
frame:RegisterEvent("QUEST_TURNED_IN")
frame:RegisterEvent("PLAYER_DEAD")
frame:RegisterEvent("ZONE_CHANGED_NEW_AREA")
frame:SetScript("OnEvent", function(_, event, ...)
    if not ns.char then return end
    if event == "PLAYER_ENTERING_WORLD" then
        local login = ...
        if login or not ns.char.session then Start() end
        Seen()
        Zone()
        return
    end
    local session = ns.char.session
    if not session then return end
    if event == "PLAYER_XP_UPDATE" then
        local now, before = Clean(UnitXP("player")) or 0, xp or 0
        if level and UnitLevel("player") > level then -- what was left of the last level, then the new
            session.xp = session.xp + (xpMax or before) - before + now
        elseif now >= before then
            session.xp = session.xp + now - before
        end
        Seen()
    elseif event == "QUEST_TURNED_IN" then
        local id = Clean((...))
        session.turnedIn = session.turnedIn + 1
        if id then
            session.quests[#session.quests + 1] = { id = id, title = ns.Game.QuestTitle(id) }
            if #session.quests > MAX_QUESTS then tremove(session.quests, 1) end
        end
    elseif event == "PLAYER_DEAD" then
        session.deaths = session.deaths + 1
    else
        Zone()
    end
end)

ns.AddCollector("session", function(char)
    local session = ns.char and ns.char.session
    if not session then return end
    char.session = {
        start = session.start, money = session.money, level = session.level, xp = session.xp,
        quests = session.quests, turnedIn = session.turnedIn, deaths = session.deaths, zones = session.zones,
    }
end)

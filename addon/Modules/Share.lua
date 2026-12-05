-- claude-in-wow module: an answer shared with the group. Under an answer, while in a group,
-- a button says its start in the group's chat (party, raid or instance), at the player's
-- click only: one message, plain text, as long as the chat takes.

local addonName, ns = ...

local byte, find, gmatch, gsub, sub = string.byte, string.find, string.gmatch, string.gsub, string.sub
local L = ns.L

local MOST = 255 -- bytes of a chat message
local PREFIX = "Claude: "
local MORE = "\226\128\166" -- …

-- The chat of the group the player is in, nil when in none.
local function GroupChat()
    if not IsInGroup then return nil end
    if LE_PARTY_CATEGORY_INSTANCE and IsInGroup(LE_PARTY_CATEGORY_INSTANCE) then return "INSTANCE_CHAT" end
    if IsInRaid() then return "RAID" end
    if IsInGroup() then return "PARTY" end
end

function ns.CanShare()
    return ns.On("shareButton") and GroupChat() ~= nil
end

-- A text cut to fit a byte count, on a whole character and, when it can, a word.
local function Fit(text, most)
    if #text <= most then return text end
    local cut = most - #MORE
    while cut > 0 and (byte(text, cut + 1) or 0) >= 128 and (byte(text, cut + 1) or 0) < 192 do cut = cut - 1 end
    local head = sub(text, 1, cut)
    local space = find(head, " [^ ]*$")
    if space and space > cut / 2 then head = sub(head, 1, space - 1) end
    return gsub(head, "[%s,;:]+$", "") .. MORE
end

-- What goes to the chat of an answer's plain text: its lines in one (a line that does not end
-- a sentence followed by "; "), the marks of lists and the chat's codes taken out.
function ns.ShareText(plain)
    local text = ""
    for line in gmatch(gsub(plain or "", "|", "") .. "\n", "([^\n]*)\n") do
        line = gsub(line, "^%s*[%-%*]%s+", "")
        line = gsub(line, "^%s*\226\128\162%s*", "")
        line = gsub(gsub(line, "%s+", " "), "^ ?(.-) ?$", "%1")
        if line ~= "" then
            text = text == "" and line or text .. (find(text, "[%.!%?:]$") and " " or "; ") .. line
        end
    end
    if text == "" then return nil end
    return Fit(PREFIX .. text, MOST)
end

function ns.ShareAnswer(plain)
    local chat, text = GroupChat(), ns.ShareText(plain)
    if not chat or not text then return end
    local send = C_ChatInfo and C_ChatInfo.SendChatMessage or SendChatMessage
    if not pcall(send, text, chat) then ns.Say(L.SHARE_FAILED) end
end

-- The buttons come and go with the group.
local events = CreateFrame("Frame")
events:RegisterEvent("GROUP_ROSTER_UPDATE")
events:SetScript("OnEvent", function() ns.RenderClaude() end)

ns.Module({ key = "shareButton", category = "conversation", group = "GROUP_TEXT", order = 85, title = "SHARE_MODULE", tip = "SHARE_MODULE_TIP" })

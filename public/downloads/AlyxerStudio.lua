--[[
╔══════════════════════════════════════════════════════════════════╗
║              ALYXER MARKETPLACE — STUDIO MODULE                 ║
║                    Auto-configured for your account             ║
╚══════════════════════════════════════════════════════════════════╝

QUICK START:
  1. Place this ModuleScript in ServerScriptService
  2. Create a Script in ServerScriptService with:
       local Alyxer = require(script.Parent.AlyxerStudio)
  3. Use Alyxer.registerGamepass() to map purchases to in-game perks
  4. Players who bought your assets on Alyxer get access automatically

WHAT IT DOES:
  • Checks every player against your Alyxer purchases on join
  • Automatically grants Roblox Gamepass access to buyers
  • Fires your custom callback functions for each owned asset
  • Reports usage back to Alyxer for analytics
--]]

local AlyxerStudio = {}

-- ═══════════════════════════════════════════════════════════════
-- CONFIG — Edit these values
-- ═══════════════════════════════════════════════════════════════
local CONFIG = {
  -- Your Alyxer API key (find it at alyxer.xyz/studio)
  API_KEY    = "YOUR_API_KEY_HERE",
  ALYXER_URL = "https://alyxer.xyz",
  GAME_ID    = tostring(game.GameId),
  DEBUG      = false,  -- Set true to see logs in Output
}

-- ═══════════════════════════════════════════════════════════════
-- GAMEPASS MAP
-- Add entries here for each asset you sell that has a Roblox Gamepass
-- Format:
--   [GAMEPASS_ID] = {
--     name     = "Asset name from Alyxer",
--     callback = function(player) ... end
--   }
-- ═══════════════════════════════════════════════════════════════
local GAMEPASS_MAP = {
  --[[
  EXAMPLE — replace with your real Gamepass IDs:
  
  [123456789] = {
    name = "Admin Panel",
    callback = function(player)
      -- Grant admin powers
      local adminTag = Instance.new("BoolValue")
      adminTag.Name  = "AlyxerAdmin"
      adminTag.Value = true
      adminTag.Parent = player
      print("[Alyxer] " .. player.Name .. " has Admin access")
    end
  },
  
  [987654321] = {
    name = "VIP Kit",
    callback = function(player)
      player.leaderstats.Coins.Value += 1000
    end
  },
  --]]
}

-- ═══════════════════════════════════════════════════════════════
-- INTERNALS — Do not edit below this line
-- ═══════════════════════════════════════════════════════════════
local Players            = game:GetService("Players")
local MarketplaceService = game:GetService("MarketplaceService")
local HttpService        = game:GetService("HttpService")
local RunService         = game:GetService("RunService")

local function log(...)
  if CONFIG.DEBUG then
    print("[Alyxer]", ...)
  end
end

local function httpPost(endpoint, data)
  if not RunService:IsServer() then return nil end
  local ok, result = pcall(function()
    return HttpService:RequestAsync({
      Url     = CONFIG.ALYXER_URL .. endpoint,
      Method  = "POST",
      Headers = {
        ["Content-Type"] = "application/json",
        ["X-API-Key"]    = CONFIG.API_KEY,
        ["X-Game-Id"]    = CONFIG.GAME_ID,
      },
      Body = HttpService:JSONEncode(data or {}),
    })
  end)
  if not ok then log("HTTP error:", result); return nil end
  if result.StatusCode ~= 200 then log("API:", result.StatusCode); return nil end
  local decoded
  pcall(function() decoded = HttpService:JSONDecode(result.Body) end)
  return decoded
end

local function ownsGamepass(player, id)
  local ok, owns = pcall(MarketplaceService.UserOwnsGamePassAsync, MarketplaceService, player.UserId, id)
  return ok and owns
end

local function checkAndGrantPlayer(player)
  log("Checking:", player.Name)
  for gpId, asset in pairs(GAMEPASS_MAP) do
    if ownsGamepass(player, gpId) then
      log(player.Name, "→", asset.name, "(Gamepass", gpId, ")")
      -- Fire callback
      if asset.callback then
        local ok, err = pcall(asset.callback, player)
        if not ok then warn("[Alyxer] Callback error for", asset.name, ":", err) end
      end
      -- Notify Alyxer (fire and forget)
      task.spawn(httpPost, "/api/studio/grant", {
        player_id   = player.UserId,
        player_name = player.Name,
        gamepass_id = gpId,
        asset_name  = asset.name,
      })
    end
  end
end

-- ── PUBLIC API ─────────────────────────────────────────────────

--- Register a gamepass to check and grant on player join
--- @param gamepassId  number   Your Roblox Gamepass ID
--- @param name        string   Asset name (for logging)
--- @param callback    function Called with (player) when ownership confirmed
function AlyxerStudio.registerGamepass(gamepassId, name, callback)
  GAMEPASS_MAP[gamepassId] = { name = name, callback = callback }
  log("Registered:", name, "(GP:" .. gamepassId .. ")")
end

--- Manually check a player (useful for rejoins, level changes, etc.)
function AlyxerStudio.checkPlayer(player)
  checkAndGrantPlayer(player)
end

--- Prompt a player to buy a gamepass (e.g. from a shop UI)
function AlyxerStudio.promptPurchase(player, gamepassId)
  MarketplaceService:PromptGamePassPurchase(player, gamepassId)
end

--- Get all registered gamepasses
function AlyxerStudio.getRegisteredGamepasses()
  return GAMEPASS_MAP
end

-- ── AUTO HOOKS ──────────────────────────────────────────────────

-- Check players on join
Players.PlayerAdded:Connect(function(player)
  task.wait(2)  -- Brief delay for loading
  checkAndGrantPlayer(player)
end)

-- Check existing players (if module loads late)
for _, player in ipairs(Players:GetPlayers()) do
  task.spawn(function()
    task.wait(1)
    checkAndGrantPlayer(player)
  end)
end

-- Re-check on gamepass purchase during session
MarketplaceService.PromptGamePassPurchaseFinished:Connect(function(player, gpId, purchased)
  if purchased and GAMEPASS_MAP[gpId] then
    log(player.Name, "just bought GP", gpId)
    checkAndGrantPlayer(player)
  end
end)

log("Module loaded ✓ — Game:", CONFIG.GAME_ID)

return AlyxerStudio

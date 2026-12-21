/* ==========================================
   NIGHT ROAD｜遊戲狀態管理
   檔案：game-state.js

   負責：
   1. 建立遊戲及玩家資料
   2. 管理遊戲狀態
   3. 儲存及讀取遊戲進度
   4. 補強舊版本存檔
   5. 更新玩家資料
========================================== */

window.NIGHTROAD_STATE = (() => {
    "use strict";

    const STORAGE_KEY = "nightRoadHostGame_v3";
    let state = null;
    let committedStateJson = null;

    function restoreCommittedState() {
        state = committedStateJson
            ? JSON.parse(committedStateJson)
            : null;
    }

    /* ==========================================
       建立玩家
    ========================================== */

    function createPlayer(id, role) {
        return {
            id,
            name: `玩家 ${id}`,
            role,

            sanity: 4,
            maxSanity: 4,

            items: [],
            clues: [],
            actions: [],

            location: null,
            // 上一回合結束時的位置，供 EVENT-06 等事件判定
            previousRoundLocation: null,
            previousRoundLocationRound: null,

            specialAbility: {
                used: false
            },

            escaped: false
        };
    }

    /* ==========================================
       舊存檔玩家資料補強
    ========================================== */

    function migratePlayer(player) {
        if (!Array.isArray(player.items)) {
            player.items = [];
        }

        if (!Array.isArray(player.clues)) {
            player.clues = [];
        }

        if (!Array.isArray(player.actions)) {
            player.actions = [];
        }

        if (player.sanity == null) {
            player.sanity = 4;
        }

        if (player.maxSanity == null) {
            player.maxSanity = 4;
        }

        if (player.location === undefined) {
            player.location = null;
        }
        // 舊存檔相容：補上上一回合位置紀錄
        if (player.previousRoundLocation === undefined) {
            player.previousRoundLocation = null;
        }

        if (player.previousRoundLocationRound === undefined) {
            player.previousRoundLocationRound = null;
        }
        if (player.escaped === undefined) {
            player.escaped = false;
        }

        if (
            !player.specialAbility ||
            typeof player.specialAbility !== "object" ||
            Array.isArray(player.specialAbility)
        ) {
            player.specialAbility = {
                used: false
            };
        } else {
            player.specialAbility.used =
                player.specialAbility.used === true;
        }

        return player;
    }

    /* ==========================================
       舊存檔遊戲資料補強
    ========================================== */

    function migrateGame(data) {
        const arrayFields = [
            "hiddenRules",
            "verifiedRules",
            "escapeClues",
            "legendClues",
            "usedEvents",
            "usedClues",
            "usedItems",
            "eventEffectsResolved"
        ];

        // 補齊必要陣列
        arrayFields.forEach(field => {
            if (!Array.isArray(data[field])) {
                data[field] = [];
            }
        });
        // 記錄每張線索卡實際取得的地點
        if (
            !data.clueAcquisitionLocations ||
            typeof data.clueAcquisitionLocations !== "object" ||
            Array.isArray(data.clueAcquisitionLocations)
        ) {
            data.clueAcquisitionLocations = {};
        }
        // 補齊一般欄位
        if (data.exitToken === undefined) {
            data.exitToken = false;
        }

        if (data.currentEvent === undefined) {
            data.currentEvent = null;
        }

        if (
            !data.protections ||
            typeof data.protections !== "object" ||
            Array.isArray(data.protections)
        ) {
            data.protections = {};
        }

        if (data.hiddenEndingUnlocked === undefined) {
            data.hiddenEndingUnlocked = false;
        }

        // 局級結局欄位：舊存檔預設為尚未結束
        if (data.gameStatus === undefined) {
            data.gameStatus = "ongoing";
        }

        if (data.endingType === undefined) {
            data.endingType = null;
        }

        if (data.endedAt === undefined) {
            data.endedAt = null;
        }

        if (data.endingRound === undefined) {
            data.endingRound = null;
        }

        // 可中斷並於重新載入後恢復的事件派送工作階段。
        if (
            data.eventResolution === undefined ||
            data.eventResolution === null ||
            typeof data.eventResolution !== "object" ||
            Array.isArray(data.eventResolution)
        ) {
            data.eventResolution = null;
        }

        if (data.pendingCard === undefined) {
            data.pendingCard = null;
        }

        if (data.phaseCompleted === undefined) {
            data.phaseCompleted = false;
        }

        if (data.currentRound == null) {
            data.currentRound = 1;
        }

        if (data.currentPhase == null) {
            data.currentPhase = "event";
        }

        if (data.currentPlayerIndex == null) {
            data.currentPlayerIndex = 0;
        }

        if (!Array.isArray(data.logs)) {
            data.logs = [];
        }

        if (!Array.isArray(data.history)) {
            data.history = [];
        }

        if (data.playerCount == null) {
            data.playerCount = data.players.length;
        }

        if (data.createdAt == null) {
            data.createdAt = new Date().toISOString();
        }

        // 補強玩家資料
        data.players = data.players.map(migratePlayer);

        return data;
    }

    /* ==========================================
       檢查遊戲資料格式
    ========================================== */

    function isValidGameData(data) {
        if (
            !data ||
            typeof data !== "object" ||
            data.started !== true ||
            !Array.isArray(data.players) ||
            ![5, 6].includes(data.players.length)
        ) {
            return false;
        }

        // 確認每位玩家都是有效物件
        if (
            data.players.some(player =>
                !player ||
                typeof player !== "object" ||
                Array.isArray(player)
            )
        ) {
            return false;
        }

        // 確認角色不可重複
        const roles = data.players.map(player => player.role);

        if (
            roles.some(role => !role) ||
            new Set(roles).size !== roles.length
        ) {
            return false;
        }

        // 確認玩家 ID 不可重複
        const playerIds = data.players.map(player => player.id);

        if (
            playerIds.some(id => id == null) ||
            new Set(playerIds).size !== playerIds.length
        ) {
            return false;
        }

        // 新欄位採選擇性驗證，讓尚未遷移的舊存檔仍可載入。
        if (
            data.gameStatus !== undefined &&
            !["ongoing", "won", "lost"].includes(data.gameStatus)
        ) {
            return false;
        }

        if (
            data.endingType !== undefined &&
            data.endingType !== null &&
            !["escape", "truth", "failed"].includes(data.endingType)
        ) {
            return false;
        }

        if (
            data.endedAt !== undefined &&
            data.endedAt !== null &&
            typeof data.endedAt !== "string"
        ) {
            return false;
        }

        if (
            data.endingRound !== undefined &&
            data.endingRound !== null &&
            (!Number.isInteger(data.endingRound) ||
                data.endingRound < 1 ||
                data.endingRound > 6)
        ) {
            return false;
        }

        return true;
    }

    /* ==========================================
       建立新遊戲
    ========================================== */

    function createGame(playerRoles) {
        if (
            !Array.isArray(playerRoles) ||
            ![5, 6].includes(playerRoles.length)
        ) {
            throw new Error("遊戲人數必須為 5～6 人！");
        }

        if (playerRoles.some(role => !role)) {
            throw new Error("請完成所有玩家的角色分配！");
        }

        if (new Set(playerRoles).size !== playerRoles.length) {
            throw new Error(
                "角色不可重複，每位玩家必須使用不同角色！"
            );
        }

        const previousStateJson = committedStateJson;

        state = {
            started: true,
            playerCount: playerRoles.length,

            currentRound: 1,
            currentPhase: "event",
            currentPlayerIndex: 0,

            players: playerRoles.map((role, index) =>
                createPlayer(index + 1, role)
            ),

            hiddenRules: [],
            verifiedRules: [],
            escapeClues: [],
            legendClues: [],

            exitToken: false,

            usedEvents: [],
            usedClues: [],

            // 記錄每張線索卡實際取得的地點
            clueAcquisitionLocations: {},
            
            usedItems: [],
            eventEffectsResolved: [],

            protections: {},
            hiddenEndingUnlocked: false,

            gameStatus: "ongoing",
            endingType: null,
            endedAt: null,
            endingRound: null,

            eventResolution: null,

            currentEvent: null,
            pendingCard: null,
            phaseCompleted: false,

            logs: [],
            history: [],

            createdAt: new Date().toISOString()
        };

        if (!save()) {
            committedStateJson = previousStateJson;
            return false;
        }

        return state;
    }

    /* ==========================================
       取得遊戲狀態
    ========================================== */

    function get() {
        return state;
    }

    /* ==========================================
       設定遊戲狀態
       用於復原、探索失敗及歷史紀錄還原
    ========================================== */

    function set(newState) {
        if (!isValidGameData(newState)) {
            console.error(
                "無法設定遊戲狀態：資料格式錯誤。"
            );

            return false;
        }

        window.NIGHTROAD_HISTORY?.cancelPendingSnapshot?.();

        // 補齊舊資料或歷史紀錄缺少的欄位
        migrateGame(newState);

        state = newState;

        if (!save()) {
            return false;
        }

        return true;
    }

    /* ==========================================
       儲存遊戲
    ========================================== */

    function save() {
        if (!state) {
            return false;
        }

        try {
            window.NIGHTROAD_HISTORY?.prepareSnapshotForSave?.(state);
            const serialized = JSON.stringify(state);

            localStorage.setItem(
                STORAGE_KEY,
                serialized
            );

            committedStateJson = serialized;

            return true;
        } catch (error) {
            try {
                restoreCommittedState();
            } catch (restoreError) {
                state = null;
                console.error("遊戲狀態回滾失敗：", restoreError);
            }

            console.error("遊戲資料儲存失敗：", error);
            return false;
        }
    }

    /* ==========================================
       載入遊戲
    ========================================== */

    function load() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);

            if (!raw) {
                return null;
            }

            const data = JSON.parse(raw);

            // 檢查存檔基本格式
            if (!isValidGameData(data)) {
                throw new Error("遊戲資料格式錯誤");
            }

            // 先把原始存檔設為回滾基準，再執行舊資料遷移。
            committedStateJson = raw;
            state = data;

            // 補強舊存檔缺少的欄位
            migrateGame(data);

            // 將補強後的資料重新寫入存檔
            if (!save()) {
                state = null;
                return null;
            }

            return state;
        } catch (error) {
            console.error(
                "遊戲資料讀取失敗：",
                error
            );

            return null;
        }
    }

    /* ==========================================
       清除遊戲
    ========================================== */

    function clear() {
        try {
            localStorage.removeItem(STORAGE_KEY);
            state = null;
            committedStateJson = null;
            return true;
        } catch (error) {
            try {
                restoreCommittedState();
            } catch (restoreError) {
                state = null;
                console.error("遊戲狀態回滾失敗：", restoreError);
            }

            console.error("清除遊戲存檔失敗：", error);
            return false;
        }
    }

    /* ==========================================
       取得指定玩家
    ========================================== */

    function getPlayer(playerId) {
        if (
            !state ||
            !Array.isArray(state.players)
        ) {
            return null;
        }

        return state.players.find(player =>
            player.id === Number(playerId)
        ) || null;
    }

    /* ==========================================
       更新玩家資料
    ========================================== */

    function updatePlayer(playerId, callback) {
        if (typeof callback !== "function") {
            return false;
        }

        const player = getPlayer(playerId);

        if (!player) {
            return false;
        }

        try {
            callback(player);
            return save();
        } catch (error) {
            restoreCommittedState();
            console.error("更新玩家資料失敗：", error);
            return false;
        }
    }

    /* ==========================================
       對外提供功能
    ========================================== */

    return {
        createGame,
        get,
        set,
        save,
        load,
        clear,
        getPlayer,
        updatePlayer
    };
})();


/* ==========================================
   NIGHT ROAD｜效果系統核心
   檔案：effects-core.js
========================================== */

(() => {
    "use strict";

    const E = window.NIGHTROAD_EFFECTS = {};

    // 連結遊戲共用模組
    E.DATA = window.NIGHTROAD_GAME_DATA;
    E.STATE = window.NIGHTROAD_STATE;
    E.HISTORY = window.NIGHTROAD_HISTORY;
    E.CARD_SELECTOR = window.NIGHTROAD_CARD_SELECTOR;

    /* ==========================================
       統一結果格式
    ========================================== */

    E.result = function (success, message, extra = {}) {
        return {
            success,
            message,
            ...extra
        };
    };

    /* ==========================================
       檢查必要模組
    ========================================== */

    E.checkModules = function () {
        return Boolean(
            E.DATA &&
            Array.isArray(E.DATA.rules) &&
            typeof E.DATA.find === "function" &&

            E.STATE &&
            typeof E.STATE.get === "function" &&
            typeof E.STATE.set === "function" &&
            typeof E.STATE.save === "function" &&
            typeof E.STATE.getPlayer === "function" &&

            E.HISTORY &&
            typeof E.HISTORY.snapshot === "function" &&
            typeof E.HISTORY.log === "function" &&
            typeof E.HISTORY.undo === "function" &&

            E.CARD_SELECTOR &&
            typeof E.CARD_SELECTOR.getCard === "function"
        );
    };

    /* ==========================================
       取得遊戲狀態
    ========================================== */

    E.getState = function () {
        if (
            !E.STATE ||
            typeof E.STATE.get !== "function"
        ) {
            return null;
        }

        return E.STATE.get();
    };

    /* ==========================================
       取得玩家資料
    ========================================== */

    E.getPlayer = function (playerId) {
        const state = E.getState();

        if (!state || !Array.isArray(state.players)) {
            return null;
        }

        return state.players.find(
            player => Number(player.id) === Number(playerId)
        ) || null;
    };

    /* ==========================================
       儲存遊戲狀態
    ========================================== */

    E.saveState = function () {
        if (
            !E.STATE ||
            typeof E.STATE.save !== "function"
        ) {
            return false;
        }

        return E.STATE.save();
    };

    /* ==========================================
       新增遊戲紀錄
    ========================================== */

    E.addLog = function (message, options = {}) {
        if (
            !E.HISTORY ||
            typeof E.HISTORY.log !== "function"
        ) {
            return false;
        }

        return E.HISTORY.log(message, options);
    };

    /* ---------- 將效果結果與一筆遊戲紀錄合併存檔 ---------- */

    E.commit = function (message = null) {
        if (
            message !== null &&
            (!E.HISTORY ||
                !E.HISTORY.log(message, { deferSave: true }))
        ) {
            return false;
        }

        const saved = E.saveState();
        const P = window.NIGHTROAD_PLAY;

        if (P) {
            P.gameData = E.getState();
        }

        return saved;
    };

    /* ==========================================
       建立操作前快照
    ========================================== */

    E.snapshot = function () {
        if (
            !E.HISTORY ||
            typeof E.HISTORY.snapshot !== "function"
        ) {
            return false;
        }

        // 必須回傳實際快照結果
        return E.HISTORY.snapshot();
    };

    /* ==========================================
       隨機排序
    ========================================== */

    E.shuffle = function (array) {
        if (!Array.isArray(array)) {
            return [];
        }

        const result = [...array];

        for (let i = result.length - 1; i > 0; i--) {
            const j = Math.floor(
                Math.random() * (i + 1)
            );

            [result[i], result[j]] = [
                result[j],
                result[i]
            ];
        }

        return result;
    };

    console.log("NIGHT ROAD 效果系統核心模組載入完成。");

})();

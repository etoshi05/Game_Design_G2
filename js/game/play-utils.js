/* ==========================================
   NIGHT ROAD｜共用工具
   檔案：play-utils.js
========================================== */

(() => {
    "use strict";

    const P = window.NIGHTROAD_PLAY;

    if (!P) {
        console.error("play-config.js 尚未載入。");
        return;
    }


    /* ---------- 取得 HTML 元素 ---------- */

    P.$ = function (id) {
        return document.getElementById(id);
    };


    /* ---------- 隨機排序 ---------- */

    P.shuffle = function (array) {
        if (!Array.isArray(array)) {
            console.error("shuffle 需要傳入陣列。");
            return [];
        }

        const result = [...array];

        for (let i = result.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));

            [result[i], result[j]] = [
                result[j],
                result[i]
            ];
        }

        return result;
    };


    /* ---------- 建立 HTML 元素 ---------- */

    P.makeElement = function (tag, className, text) {
        const node = document.createElement(tag);

        if (className) {
            node.className = className;
        }

        if (text !== undefined) {
            node.textContent = text;
        }

        return node;
    };


    /* ---------- 控制元素顯示 ---------- */

    P.setVisible = function (element, visible) {
        if (!element) return;

        element.hidden = !visible;
    };


    /* ---------- 遊戲結束狀態 ---------- */

    P.isGameEnded = function () {
        return Boolean(
            P.gameData &&
            P.gameData.gameStatus !== "ongoing"
        );
    };

    P.rejectEndedGameAction = function () {
        if (!P.isGameEnded()) {
            return false;
        }

        P.showInlineMessage("本局已結束，不能再執行一般遊戲操作。");
        return true;
    };


    /* ---------- 顯示提示訊息 ---------- */

    P.showInlineMessage = function (message, type = "error") {
        const el = P.el;

        if (!el) return;

        const color = type === "success"
            ? "#2e9d68"
            : type === "info"
                ? ""
                : "#e05252";

        // 優先顯示玩家行動結果
        if (
            el.actionResult &&
            el.actionArea &&
            !el.actionArea.hidden
        ) {
            el.actionResult.textContent = message;
            el.actionResult.style.color = color;
            return;
        }

        // 非行動階段顯示主持人提示
        if (el.hostHintText) {
            el.hostHintText.textContent = message;
            el.hostHintText.style.color = color;
        }
    };


    /* ---------- 更新主持人提示 ---------- */

    P.updateHostHint = function (message) {
        if (!P.el?.hostHintText) return;

        P.el.hostHintText.textContent = message;
        P.el.hostHintText.style.color = "";
    };


    /* ---------- 儲存遊戲狀態 ---------- */

    P.save = function () {
        if (!P.STATE) {
            console.error("遊戲狀態模組尚未載入。");
            return false;
        }

        const success = P.STATE.save();

        if (!success) {
            P.gameData = P.STATE.get();
            console.error("遊戲狀態儲存失敗。");
            return false;
        }

        const gameData = P.STATE.get();

        if (!gameData) {
            console.error("無法取得最新遊戲狀態。");
            return false;
        }

        P.gameData = gameData;

        return true;
    };

})();

/* ==========================================
   NIGHT ROAD｜GAME HISTORY
   操作紀錄與復原系統

   負責：
   1. 保存操作前的完整遊戲狀態
   2. 撤銷上一個操作
   3. 新增遊戲操作紀錄
   4. 清除操作歷史
========================================== */

window.NIGHTROAD_HISTORY = (() => {
    "use strict";

    const MAX_HISTORY = 30;
    const MAX_LOGS = 150;
    let pendingSnapshot = null;
    let snapshotVersion = 0;

    /* ==========================================
       保存操作前的完整遊戲狀態
    ========================================== */

    function snapshot() {
        const state = window.NIGHTROAD_STATE.get();
        if (!state) return false;

        try {
            const snapshotData = JSON.parse(JSON.stringify(state));
            delete snapshotData.history;

            if (!pendingSnapshot) {
                const version = ++snapshotVersion;
                pendingSnapshot = { version, data: snapshotData };
                Promise.resolve().then(() => {
                    if (pendingSnapshot?.version === version) {
                        pendingSnapshot = null;
                    }
                });
            }
            return true;
        } catch (error) {
            console.error("無法建立遊戲歷史快照。", error);
            return false;
        }
    }

    function prepareSnapshotForSave(state) {
        if (!pendingSnapshot || !state) return false;
        const snapshotData = pendingSnapshot.data;
        pendingSnapshot = null;

        if (!Array.isArray(state.history)) state.history = [];
        state.history.push(snapshotData);
        if (state.history.length > MAX_HISTORY) state.history.shift();
        return true;
    }

    function cancelPendingSnapshot() {
        pendingSnapshot = null;
        snapshotVersion++;
        return true;
    }

    /* ==========================================
       撤銷上一個操作
    ========================================== */

    function undo() {
        cancelPendingSnapshot();
        const state = window.NIGHTROAD_STATE.get();

        if (!state) {
            return {
                success: false,
                message: "目前沒有進行中的遊戲。"
            };
        }

        if (
            state.gameStatus &&
            state.gameStatus !== "ongoing"
        ) {
            return {
                success: false,
                message: "本局結局已成立，不能復原結束的遊戲。"
            };
        }

        if (
            !Array.isArray(state.history) ||
            state.history.length === 0
        ) {
            return {
                success: false,
                message: "沒有可以復原的操作。"
            };
        }

        // 取得最近一次操作前的狀態
        const previous = state.history[
            state.history.length - 1
        ];

        if (
            !previous ||
            typeof previous !== "object" ||
            !Array.isArray(previous.players)
        ) {
            return {
                success: false,
                message: "歷史紀錄格式錯誤，無法復原。"
            };
        }

        // 保留尚未復原的歷史紀錄
        const remainingHistory = state.history.slice(0, -1);

        // 建立完整的還原資料
        const restoredState = {
            ...previous,
            history: remainingHistory,
            // 保留完整操作日誌，並把復原標記與狀態一併提交。
            logs: Array.isArray(state.logs)
                ? state.logs.slice()
                : []
        };

        restoredState.logs.push({
            message: "主持人撤銷上一個操作。",
            time: new Date().toLocaleTimeString("zh-TW", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit"
            })
        });

        if (restoredState.logs.length > MAX_LOGS) {
            restoredState.logs.shift();
        }

        // 使用 STATE.set 統一還原遊戲狀態
        const restored = window.NIGHTROAD_STATE.set(
            restoredState
        );

        if (!restored) {
            return {
                success: false,
                message: "遊戲狀態還原失敗，請檢查歷史紀錄。"
            };
        }

        return {
            success: true,
            message: "已成功復原上一個操作。"
        };
    }

    /* ==========================================
       新增遊戲紀錄
    ========================================== */

    function log(message, options = {}) {
        const state = window.NIGHTROAD_STATE.get();

        if (!state) {
            return false;
        }

        if (!Array.isArray(state.logs)) {
            state.logs = [];
        }

        const previousLogs = state.logs.slice();

        state.logs.push({
            message: String(message),
            time: new Date().toLocaleTimeString("zh-TW", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit"
            })
        });

        // 限制遊戲紀錄數量
        if (state.logs.length > MAX_LOGS) {
            state.logs.shift();
        }

        if (options.deferSave === true) {
            return true;
        }

        // 確認紀錄是否成功儲存
        if (!window.NIGHTROAD_STATE.save()) {
            state.logs = previousLogs;

            return false;
        }

        return true;
    }

    /* ==========================================
       清除操作歷史
    ========================================== */

    function clear() {
        cancelPendingSnapshot();
        const state = window.NIGHTROAD_STATE.get();

        if (!state) {
            return false;
        }

        const previousHistory = Array.isArray(state.history)
            ? state.history.slice()
            : [];

        state.history = [];

        if (!window.NIGHTROAD_STATE.save()) {
            state.history = previousHistory;

            return false;
        }

        return true;
    }

    /* ==========================================
       對外提供功能
    ========================================== */

    return {
        snapshot,
        prepareSnapshotForSave,
        cancelPendingSnapshot,
        undo,
        log,
        clear
    };
})();

/* ==========================================
   NIGHT ROAD｜線索與逃生信物
   檔案：effects-clues.js
========================================== */

(() => {
    "use strict";

    const E = window.NIGHTROAD_EFFECTS;

    if (!E) {
        console.error("找不到 NIGHTROAD_EFFECTS 核心模組。");
        return;
    }

    // 線索分類
    const ESCAPE_CLUES = ["CLUE-06", "CLUE-07"];
    const LEGEND_CLUES = ["CLUE-11", "CLUE-12"];

    /* ==========================================
       取得一般線索
    ========================================== */

    E.collectClue = function (playerId, clueId, options = {}) {
        const state = E.getState();
        const player = E.getPlayer(playerId);

        if (!state || !player || !Array.isArray(player.clues)) {
            return E.result(
                false,
                "玩家資料不正確。"
            );
        }

        if (!clueId) {
            return E.result(
                false,
                "缺少線索編號。"
            );
        }

        if (player.clues.includes(clueId)) {
            return E.result(
                false,
                "玩家已經取得這張線索。"
            );
        }

        // 取得線索
        player.clues.push(clueId);

        // 同步記錄指定逃生線索
        if (ESCAPE_CLUES.includes(clueId)) {
            if (!Array.isArray(state.escapeClues)) {
                state.escapeClues = [];
            }

            if (!state.escapeClues.includes(clueId)) {
                state.escapeClues.push(clueId);
            }
        }

        // 同步記錄故事線索
        if (LEGEND_CLUES.includes(clueId)) {
            if (!Array.isArray(state.legendClues)) {
                state.legendClues = [];
            }

            if (!state.legendClues.includes(clueId)) {
                state.legendClues.push(clueId);
            }
        }

        const message = `${player.name} 取得線索：${clueId}`;

        if (
            options.skipCommit !== true &&
            !E.commit(message)
        ) {
            return E.result(
                false,
                "線索取得儲存失敗，已回復操作前狀態。"
            );
        }

        return E.result(
            true,
            message,
            {
                player,
                clueId
            }
        );
    };

    /* ==========================================
       取得逃生線索
    ========================================== */

    E.collectEscapeClue = function (playerId, clueId, options = {}) {
        if (!ESCAPE_CLUES.includes(clueId)) {
            return E.result(
                false,
                "這張卡不是指定逃生線索。"
            );
        }

        const result = E.collectClue(
            playerId,
            clueId,
            options
        );

        if (!result.success) {
            return result;
        }

        return E.result(
            true,
            `${result.player.name} 取得指定逃生線索：${clueId}`,
            {
                player: result.player,
                clueId
            }
        );
    };

    /* ==========================================
       取得出口信物
       僅供相容舊功能使用
    ========================================== */

    E.collectExitToken = function () {
        return E.result(
            false,
            "出口通行資格必須透過使用 ITEM-04 銅製鑰匙取得。"
        );
    };

    console.log("NIGHT ROAD 線索效果模組載入完成。");

})();

/* ==========================================
   NIGHT ROAD｜逃生條件判定
   檔案：effects-escape.js
========================================== */

(() => {
    "use strict";

    const E = window.NIGHTROAD_EFFECTS;

    if (!E) {
        console.error("找不到 NIGHTROAD_EFFECTS 核心模組。");
        return;
    }

    /* ==========================================
       檢查逃生條件
    ========================================== */

    E.checkEscapeConditions = function () {
        const state = E.getState();

        if (!state) {
            return E.result(
                false,
                "目前沒有進行中的遊戲。"
            );
        }

        const verifiedRules = Array.isArray(state.verifiedRules)
            ? state.verifiedRules
            : [];

        const escapeClues = Array.isArray(state.escapeClues)
            ? state.escapeClues
            : [];

        // 條件一：至少兩條已驗證規則
        const hasRules = verifiedRules.length >= 2;

        // 條件二：必須同時取得兩張指定逃生線索
        const hasClue06 = escapeClues.includes("CLUE-06");
        const hasClue07 = escapeClues.includes("CLUE-07");

        const hasClues = hasClue06 && hasClue07;

        // 條件三：使用銅製鑰匙取得出口通行資格
        const hasToken = state.exitToken === true;

        // 整理尚未完成的條件
        const missing = [];

        if (!hasRules) {
            missing.push("至少 2 條已驗證有效規則");
        }

        if (!hasClue06) {
            missing.push("CLUE-06 山徑地圖");
        }

        if (!hasClue07) {
            missing.push("CLUE-07 村口紀錄");
        }

        if (!hasToken) {
            missing.push("使用 ITEM-04 銅製鑰匙開啟出口");
        }

        const success = missing.length === 0;

        return E.result(
            success,
            success
                ? "已符合全部逃生條件，可以嘗試逃離村莊。"
                : `尚未符合逃生條件：${missing.join("、")}`,
            {
                hasRules,
                hasClues,
                hasClue06,
                hasClue07,
                hasToken,
                missing
            }
        );
    };

    /* ==========================================
       集中判定局級結局
       trigger: "escape" | "deadline"
    ========================================== */

    E.resolveGameEnding = function (trigger) {
        const state = E.getState();

        if (!state || !Array.isArray(state.players)) {
            return E.result(false, "目前沒有進行中的遊戲。");
        }

        const allPlayersEscaped =
            state.players.length > 0 &&
            state.players.every(player => player.escaped === true);

        if (state.gameStatus && state.gameStatus !== "ongoing") {
            return E.result(
                true,
                "本局結局已經成立。",
                {
                    ended: true,
                    alreadyEnded: true,
                    allPlayersEscaped,
                    gameStatus: state.gameStatus,
                    endingType: state.endingType
                }
            );
        }

        if (trigger !== "escape" && trigger !== "deadline") {
            return E.result(false, "結局判定時機不正確。");
        }

        if (trigger === "deadline" && state.currentRound < 6) {
            return E.result(
                false,
                "第六回合結束前不能進行期限失敗判定。"
            );
        }

        if (!allPlayersEscaped && trigger === "escape") {
            return E.result(
                true,
                "個別玩家已逃離，仍有玩家尚未正式逃離。",
                {
                    ended: false,
                    alreadyEnded: false,
                    allPlayersEscaped: false
                }
            );
        }

        let endingType;

        if (!allPlayersEscaped) {
            // 第六回合期限到時，未全員正式逃離即判定失敗。
            endingType = "failed";
            state.gameStatus = "lost";
        } else {
            const legendClues = Array.isArray(state.legendClues)
                ? state.legendClues
                : [];
            const hasTruthClues =
                legendClues.includes("CLUE-11") &&
                legendClues.includes("CLUE-12");

            endingType = hasTruthClues ? "truth" : "escape";
            state.gameStatus = "won";
            state.hiddenEndingUnlocked = hasTruthClues;
        }

        state.endingType = endingType;
        state.endedAt = new Date().toISOString();
        state.endingRound = state.currentRound;

        const endingNames = {
            escape: "成功逃離",
            truth: "揭開真相",
            failed: "未能逃離"
        };

        return E.result(
            true,
            `本局結局：${endingNames[endingType]}。`,
            {
                ended: true,
                alreadyEnded: false,
                allPlayersEscaped,
                gameStatus: state.gameStatus,
                endingType,
                endingRound: state.endingRound
            }
        );
    };

    console.log("NIGHT ROAD 逃生條件模組載入完成。");

})();

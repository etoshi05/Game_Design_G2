
/* ==========================================
   NIGHT ROAD｜卡牌效果統一執行
   檔案：effects-cards.js
========================================== */

(() => {
    "use strict";

    const E = window.NIGHTROAD_EFFECTS;

    if (!E) {
        console.error("找不到 NIGHTROAD_EFFECTS 核心模組。");
        return;
    }

    E.apply = function (cardId, playerId, context = {}) {
        if (!E.checkModules()) {
            return E.result(false, "遊戲模組尚未正確載入。");
        }

        const state = E.getState();
        const card = E.CARD_SELECTOR.getCard(cardId);

        if (!state || !card) {
            return E.result(false, "找不到卡牌或遊戲資料。");
        }

        if (!card.confirmed || !card.effect) {
            return E.result(
                false,
                "此卡牌效果尚未建檔，無法自動執行。",
                { requiresHost: true, card }
            );
        }

        const effect = card.effect;

        const playerRequiredTypes = [
            "sanity",
            "item",
            "clue",
            "escape-clue",
            "consume-item"
        ];

        if (
            playerRequiredTypes.includes(effect.type) &&
            !E.getPlayer(playerId)
        ) {
            return E.result(false, "請先選擇受到影響的玩家。");
        }

        if (effect.type === "verify" && !effect.ruleId) {
            return E.result(false, "尚未設定要驗證的規則。");
        }

        const supportedTypes = [
            ...playerRequiredTypes,
            "verify",
            "exit-token"
        ];

        if (!supportedTypes.includes(effect.type)) {
            return E.result(
                false,
                "不支援的卡牌效果類型。",
                { card }
            );
        }

        // 規則驗證由 verifyRule 自行管理快照
        if (effect.type === "verify") {
            return E.verifyRule(effect.ruleId, context);
        }

        // 備份執行前的完整狀態
        const backup = JSON.parse(JSON.stringify(state));

        // 一般卡牌自行建立快照
        if (context.skipSnapshot !== true) {
            if (!E.snapshot()) {
                return E.result(
                    false,
                    "無法建立卡牌操作紀錄。"
                );
            }
        }

        let actionResult;

        switch (effect.type) {
            case "sanity":
                actionResult = E.changeSanity(
                    playerId,
                    effect.value
                );
                break;

            case "item":
                actionResult = E.collectItem(
                    playerId,
                    effect.itemId || card.id,
                    { skipCommit: true }
                );
                break;

            case "clue":
                actionResult = E.collectClue(
                    playerId,
                    effect.clueId || card.id,
                    { skipCommit: true }
                );
                break;

            case "escape-clue":
                actionResult = E.collectEscapeClue(
                    playerId,
                    effect.clueId || card.id,
                    { skipCommit: true }
                );
                break;

            case "consume-item":
                actionResult = E.consumeItem(
                    playerId,
                    effect.itemId
                );
                break;

            case "exit-token":
                actionResult = E.collectExitToken();
                break;
        }

        // 效果失敗：還原執行前狀態
        if (!actionResult || !actionResult.success) {
            if (context.skipSnapshot !== true) {
                E.STATE.set(backup);

                const P = window.NIGHTROAD_PLAY;

                if (P) {
                    P.gameData = E.getState();
                }
            }

            return actionResult || E.result(
                false,
                "卡牌效果執行失敗。"
            );
        }

        // 同步最新狀態
        const P = window.NIGHTROAD_PLAY;

        if (P) {
            P.gameData = E.getState();
        }

        // 儲存遊戲狀態
        const logMessage =
            `執行卡牌 ${card.id}：${card.name}｜${actionResult.message}`;

        const saved = context.skipSave === true
            ? E.addLog(logMessage, { deferSave: true })
            : E.commit(logMessage);

        if (saved === false) {
            if (context.skipSnapshot !== true) {
                E.STATE.set(backup);

                if (P) {
                    P.gameData = E.getState();
                }
            }

            return E.result(
                false,
                "卡牌效果儲存失敗，已嘗試還原原本狀態。"
            );
        }

        return E.result(
            true,
            actionResult.message,
            {
                card,
                player: actionResult.player || E.getPlayer(playerId),
                effect: effect.type,
                details: actionResult
            }
        );
    };

    console.log("NIGHT ROAD 卡牌效果模組載入完成。");

})();

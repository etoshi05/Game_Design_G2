/* ==========================================
   NIGHT ROAD｜道具效果
   檔案：effects-items.js
========================================== */

(() => {
    "use strict";

    const E = window.NIGHTROAD_EFFECTS;

    if (!E) {
        console.error("NIGHTROAD_EFFECTS 尚未載入。");
        return;
    }


    /* ---------- 取得道具 ---------- */

    E.collectItem = function (playerId, itemId) {
        const player = E.getPlayer(playerId);

        if (!player || !Array.isArray(player.items)) {
            return E.result(false, "玩家資料不正確。");
        }

        if (!itemId) {
            return E.result(false, "缺少道具編號。");
        }

        if (player.items.includes(itemId)) {
            return E.result(false, "玩家已經持有此道具。");
        }

        player.items.push(itemId);

        return E.result(
            true,
            `${player.name} 取得道具：${itemId}`,
            { player, itemId }
        );
    };


    /* ---------- 消耗道具 ---------- */

    E.consumeItem = function (playerId, itemId) {
        const player = E.getPlayer(playerId);

        if (!player || !Array.isArray(player.items)) {
            return E.result(false, "玩家資料不正確。");
        }

        const index = player.items.indexOf(itemId);

        if (index === -1) {
            return E.result(
                false,
                "玩家沒有持有此道具。"
            );
        }

        player.items.splice(index, 1);

        return E.result(
            true,
            `${player.name} 使用道具：${itemId}`,
            { player, itemId }
        );
    };


    /* ---------- 使用道具 ---------- */

    E.useItem = function (
        playerId,
        itemId,
        context = {}
    ) {
        const state = E.getState();
        const player = E.getPlayer(playerId);

        if (!state || !player) {
            return E.result(
                false,
                "找不到遊戲或玩家資料。"
            );
        }

        if (!Array.isArray(player.items)) {
            return E.result(
                false,
                "玩家道具資料不正確。"
            );
        }

        if (!Array.isArray(player.actions)) {
            player.actions = [];
        }

        const itemIndex = player.items.indexOf(itemId);

        if (itemIndex === -1) {
            return E.result(
                false,
                "玩家沒有持有這個道具。"
            );
        }

        const item = E.DATA.find(itemId);

        if (!item || item.category !== "道具卡") {
            return E.result(
                false,
                "找不到指定道具卡。"
            );
        }

        const effect = item.useEffect;

        if (!effect || !effect.type) {
            return E.result(
                false,
                "這張道具卡尚未設定使用效果。"
            );
        }


        /* ---------- 檢查事件觸發條件 ---------- */

        if (effect.triggerEvent) {
            let eventCard = null;

            if (state.currentEvent) {
                if (typeof state.currentEvent === "string") {
                    eventCard = E.DATA.find(state.currentEvent);
                } else {
                    eventCard = state.currentEvent;
                }
            }

            const eventName =
                context.eventName || eventCard?.name;

            if (eventName !== effect.triggerEvent) {
                return E.result(
                    false,
                    `此道具只能在「${effect.triggerEvent}」事件時使用。`
                );
            }

            const currentEventId = typeof state.currentEvent === "string"
                ? state.currentEvent
                : state.currentEvent?.id;
            if (itemId === "ITEM-05" && currentEventId === "EVENT-04") {
                return E.result(
                    false,
                    "EVENT-04 的紅線必須在山徑探索確認時同批消耗，不能先單獨使用保護標記。"
                );
            }
        }


        /* ---------- 檢查使用地點 ---------- */

        if (
            effect.location &&
            context.location !== effect.location
        ) {
            return E.result(
                false,
                `此道具只能在${effect.location}使用。`
            );
        }


        /* ---------- 舊日記使用條件 ---------- */

        if (effect.type === "rule-discussion-support") {
            if (context.action !== "verify") {
                return E.result(
                    false,
                    "舊日記只能在驗證規則時使用。"
                );
            }

            if (!context.ruleId) {
                return E.result(
                    false,
                    "請先指定要討論的規則卡。"
                );
            }

            const rule = E.DATA.find(context.ruleId);

            if (!rule || rule.category !== "規則卡") {
                return E.result(
                    false,
                    "指定的規則卡不存在。"
                );
            }
        }


        /* ---------- 銅製鑰匙使用條件 ---------- */

        if (
            effect.type === "escape-key" &&
            state.exitToken === true
        ) {
            return E.result(
                false,
                "銅製鑰匙已經啟用，出口通行條件已解鎖。"
            );
        }


        /* ---------- 確認效果類型 ---------- */

        const supportedEffects = [
            "sanity-protection",
            "rule-discussion-support",
            "sanity",
            "escape-key",
            "exploration-protection",
            "extra-rule-discussion"
        ];

        if (!supportedEffects.includes(effect.type)) {
            return E.result(
                false,
                "不支援的道具效果。"
            );
        }


        /* ---------- 檢查精神值效果 ---------- */

        if (
            effect.type === "sanity" &&
            (
                typeof effect.value !== "number" ||
                !Number.isFinite(effect.value) ||
                effect.value <= 0
            )
        ) {
            return E.result(
                false,
                "道具精神值效果設定不正確。"
            );
        }


        /* ---------- 檢查額外討論時間 ---------- */

        if (
            effect.type === "extra-rule-discussion" &&
            (
                typeof effect.extraMinutes !== "number" ||
                !Number.isFinite(effect.extraMinutes) ||
                effect.extraMinutes <= 0
            )
        ) {
            return E.result(
                false,
                "額外討論時間設定不正確。"
            );
        }


        /* ---------- 建立操作前快照 ---------- */

        const snapshotResult = E.snapshot();

        if (snapshotResult === false) {
            return E.result(
                false,
                "無法建立操作紀錄，請稍後再試。"
            );
        }

        let message = "";
        let actionDetails = {};


        /* ---------- 執行道具效果 ---------- */

        switch (effect.type) {

            // 手電筒：本回合探索精神值保護
            case "sanity-protection": {
                if (!state.protections) {
                    state.protections = {};
                }

                state.protections[player.id] = {
                    type: "sanity",
                    round: state.currentRound
                };

                message =
                    `${player.name} 使用手電筒，本回合探索不受精神值減少影響。`;

                break;
            }


            // 舊日記：提供規則討論輔助
            case "rule-discussion-support": {
                message =
                    `${player.name} 使用舊日記，提供規則 ${context.ruleId} 的額外討論線索。`;

                actionDetails.ruleId = context.ruleId;

                break;
            }


            // 安神香包：恢復精神值
            case "sanity": {
                const sanityResult = E.changeSanity(
                    player.id,
                    effect.value
                );

                if (!sanityResult.success) {
                    return sanityResult;
                }

                message = sanityResult.message;

                break;
            }


            // 銅製鑰匙：取得出口信物
            case "escape-key": {
                state.exitToken = true;

                message =
                    `${player.name} 使用銅製鑰匙，已取得開啟村口大門的必要道具。`;

                break;
            }


            // 紅線：保護山徑探索
            case "exploration-protection": {
                if (!state.protections) {
                    state.protections = {};
                }

                state.protections[player.id] = {
                    type: "exploration",
                    location: effect.location,
                    round: state.currentRound
                };

                message =
                    `${player.name} 使用紅線，本回合在山徑探索不受重複路口事件限制。`;

                break;
            }


            // 舊式懷錶：額外規則討論
            case "extra-rule-discussion": {
                const durationSeconds =
                    (2 + Number(effect.extraMinutes)) * 60;

                state.extraDiscussion = {
                    durationSeconds,
                    remainingSeconds: durationSeconds,
                    running: true,
                    endsAt: Date.now() + durationSeconds * 1000
                };

                message =
                    `全隊立即進入額外規則討論，時間 ${durationSeconds / 60} 分鐘。`;

                actionDetails.extraMinutes = durationSeconds / 60;

                break;
            }

            default:
                return E.result(
                    false,
                    "不支援的道具效果。"
                );
        }


        /* ---------- 消耗道具 ---------- */

        if (effect.consume) {
            player.items.splice(itemIndex, 1);

            if (!Array.isArray(state.usedItems)) {
                state.usedItems = [];
            }

            state.usedItems.push(itemId);
        }


        /* ---------- 記錄使用道具 ---------- */

        player.actions.push({
            round: state.currentRound,
            action: "使用道具",
            cardId: itemId,
            effect: effect.type,
            ...actionDetails
        });


        /* ---------- 儲存遊戲資料 ---------- */

        if (!E.commit(message)) {
            return E.result(
                false,
                "道具效果儲存失敗，已回復操作前狀態。"
            );
        }

        return E.result(
            true,
            message,
            {
                player,
                item,
                effect: effect.type,
                ...actionDetails
            }
        );
    };

})();

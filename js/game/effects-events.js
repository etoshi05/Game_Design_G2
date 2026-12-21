/* ==========================================
   NIGHT ROAD｜事件效果
   檔案：effects-events.js
========================================== */

(() => {
    "use strict";

    const E = window.NIGHTROAD_EFFECTS;

    if (!E) {
        console.error("找不到 NIGHTROAD_EFFECTS 核心模組。");
        return;
    }

    // 取得符合保護條件的守護者
    function getEligibleGuardians(player) {
        const state = E.getState();

        if (!state || !Array.isArray(state.players)) {
            return [];
        }

        return state.players.filter(guardian => {
            if (guardian.role !== "守護者") return false;
            if (guardian.specialAbility?.used) return false;

            // 可以保護自己
            if (guardian.id === player.id) return true;

            // 只能保護同一地點的隊友
            return Boolean(
                guardian.location &&
                player.location &&
                guardian.location === player.location
            );
        });
    }

    /* ==========================================
       守護者｜穩定心神
       事件精神值扣除與保護判定
    ========================================== */

    E.applyEventSanityLoss = function (
        playerId,
        amount,
        eventId,
        reason = "事件效果",
        options = {}
    ) {
        const state = E.getState();

        const player = state?.players?.find(
            item => Number(item.id) === Number(playerId)
        );

        if (!state || !player) {
            return E.result(false, "找不到遊戲或玩家資料。");
        }

        const loss = Math.abs(Number(amount));

        if (!Number.isFinite(loss) || loss <= 0) {
            return E.result(false, "精神值扣除數值不正確。");
        }

        const guardians = getEligibleGuardians(player);

        let protectedBy = null;
        let finalLoss = loss;

        // 詢問符合條件的守護者是否發動能力
        for (const guardian of guardians) {
            const accepted = window.confirm(
                `${guardian.name} 可以使用「穩定心神」保護 ${player.name}。\n\n` +
                `本次原本會損失 ${loss} 點精神值。\n` +
                `使用後可減少 1 點損失。\n\n` +
                `是否使用角色能力？`
            );

            if (accepted) {
                protectedBy = guardian;
                finalLoss = Math.max(0, loss - 1);
                break;
            }
        }

        // 只有獨立操作才建立快照
        if (options?.skipSnapshot !== true) {
            if (!E.snapshot()) {
                return E.result(false, "無法建立事件效果操作快照。");
            }
        }

        // 精神值損失大於 0 才執行變動
        if (finalLoss > 0) {
            const sanityResult = E.changeSanity(
                player.id,
                -finalLoss
            );

            if (!sanityResult.success) {
                return sanityResult;
            }
        }

        // 精神值變動成功後才消耗守護者能力
        if (protectedBy) {
            if (!protectedBy.specialAbility) {
                protectedBy.specialAbility = {
                    used: false
                };
            }

            protectedBy.specialAbility.used = true;

            if (!Array.isArray(protectedBy.actions)) {
                protectedBy.actions = [];
            }

            protectedBy.actions.push({
                round: state.currentRound,
                action: "角色能力",
                ability: "穩定心神",
                targetPlayerId: player.id,
                eventId
            });
        }

        const message = protectedBy
            ? `${protectedBy.name} 使用「穩定心神」保護 ${player.name}，精神值損失由 ${loss} 點減少至 ${finalLoss} 點。`
            : `${player.name} 因${reason}，精神值減少 ${finalLoss} 點。`;

        const saved = options?.skipSave === true
            ? E.addLog(message, { deferSave: true })
            : E.commit(message);

        if (!saved) {
            return E.result(
                false,
                "事件效果儲存失敗，已回復操作前狀態。"
            );
        }

        return E.result(true, message, {
            player,
            protectedBy,
            originalLoss: loss,
            actualLoss: finalLoss,
            sanity: player.sanity
        });
    };


    /* ==========================================
       EVENT-03｜燈光熄滅
    ========================================== */

    E.resolveEvent03 = function (
        playerId,
        action,
        options = {}
    ) {
        const state = E.getState();
        const player = E.getPlayer(playerId);

        if (!state || !player) {
            return E.result(false, "找不到遊戲或玩家資料。");
        }

        const currentEventId =
            typeof state.currentEvent === "string"
                ? state.currentEvent
                : state.currentEvent?.id;

        if (currentEventId !== "EVENT-03") {
            return E.result(
                true,
                "目前不是燈光熄滅事件。",
                { applied: false }
            );
        }

        if (action !== "explore") {
            return E.result(
                true,
                "其他行動不受燈光熄滅事件影響。",
                { applied: false }
            );
        }

        if (!Array.isArray(state.eventEffectsResolved)) {
            state.eventEffectsResolved = [];
        }

        const resolutionKey =
            `EVENT-03-${state.currentRound}-PLAYER-${player.id}`;

        if (state.eventEffectsResolved.includes(resolutionKey)) {
            return E.result(
                false,
                "這名玩家本回合已結算過燈光熄滅事件。"
            );
        }

        const protection = state.protections?.[player.id];

        // 手電筒保護優先
        if (
            protection &&
            protection.type === "sanity" &&
            protection.round === state.currentRound
        ) {
            // 只有獨立事件操作才建立快照
            if (options?.skipSnapshot !== true) {
                if (!E.snapshot()) {
                    return E.result(false, "無法建立事件效果操作快照。");
                }
            }

            state.eventEffectsResolved.push(resolutionKey);

            if (!Array.isArray(player.actions)) {
                player.actions = [];
            }

            player.actions.push({
                round: state.currentRound,
                action: "事件結算",
                eventId: "EVENT-03",
                result: "手電筒保護成功"
            });

            const message =
                `${player.name} 使用手電筒，本次探索不受精神值懲罰。`;

            const saved = options?.skipSave === true
                ? E.addLog(message, { deferSave: true })
                : E.commit(message);

            if (!saved) {
                return E.result(
                    false,
                    "事件效果儲存失敗，已回復操作前狀態。"
                );
            }

            return E.result(true, message, {
                applied: true,
                protected: true,
                protectionType: "flashlight"
            });
        }

        // 沒有手電筒，交由通用事件精神值處理
        const result = E.applyEventSanityLoss(
            player.id,
            1,
            "EVENT-03",
            "燈光熄滅事件",
            {
                skipSnapshot: options?.skipSnapshot === true,
                skipSave: true
            }
        );

        if (!result.success) {
            return result;
        }

        // 記錄本回合已結算
        state.eventEffectsResolved.push(resolutionKey);

        if (options?.skipSave !== true && !E.saveState()) {
            return E.result(
                false,
                "事件效果儲存失敗，已回復操作前狀態。"
            );
        }

        return result;
    };

    console.log("NIGHT ROAD 事件效果模組載入完成。");

})();

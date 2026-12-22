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
            ? options?.skipLog === true
                ? true
                : E.addLog(message, { deferSave: true })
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

    /* ==========================================
       通用事件派送架構

       Handler contract:
       - 只變更傳入的遊戲狀態並回傳結果，不自行存檔。
       - { waiting: true, playerIds, prompt, choices, queueKind }
         會建立可續接的玩家處理隊列。
       - { success: true, complete: true, playerIds, message }
         會把效果完成標記及紀錄同批提交。
    ========================================== */

    const eventHandlers = new Map();

    function getEventResolutionKey(eventId, round, trigger, playerId = null) {
        const base = `${eventId}-ROUND-${round}-TRIGGER-${trigger}`;
        return playerId == null ? base : `${base}-PLAYER-${playerId}`;
    }

    function addResolvedKey(state, key) {
        if (!Array.isArray(state.eventEffectsResolved)) {
            state.eventEffectsResolved = [];
        }
        if (!state.eventEffectsResolved.includes(key)) {
            state.eventEffectsResolved.push(key);
        }
    }

    function commitEventResolution(message = null, deferSave = false) {
        if (deferSave) return true;
        return E.commit(message);
    }

    E.registerEventHandler = function (eventKey, handler) {
        if (
            typeof eventKey !== "string" ||
            !eventKey ||
            typeof handler !== "function"
        ) {
            return false;
        }
        eventHandlers.set(eventKey, handler);
        return true;
    };

    E.getEventResolution = function () {
        return E.getState()?.eventResolution || null;
    };

    E.beginEventResolution = function (eventCard) {
        const state = E.getState();
        if (!state || !eventCard?.id || !Number.isInteger(state.currentRound)) {
            return E.result(false, "事件資料不正確，無法建立派送工作階段。");
        }

        const existing = state.eventResolution;
        if (
            existing?.eventId === eventCard.id &&
            existing.round === state.currentRound
        ) {
            return E.result(true, "事件派送工作階段已存在。", {
                eventResolution: existing,
                alreadyStarted: true
            });
        }

        if (existing?.status === "waiting") {
            return E.result(false, "目前事件仍有待處理選擇，不能覆蓋工作階段。");
        }

        if (existing?.round === state.currentRound && existing.status !== "completed") {
            return E.result(false, "本回合已有另一張事件正在處理。");
        }
        if (existing?.status === "active" && existing.round < state.currentRound) {
            existing.status = "completed";
            existing.completedAt = new Date().toISOString();
        }

        state.eventResolution = {
            eventId: eventCard.id,
            eventType: eventCard.eventType || null,
            round: state.currentRound,
            status: "active",
            trigger: "onReveal",
            pendingPlayerIds: [],
            currentPlayerIndex: 0,
            completedPlayerIds: [],
            choices: {},
            choiceOptions: [],
            prompt: null,
            queueKind: null,
            completedTriggers: [],
            updatedAt: new Date().toISOString()
        };

        return E.result(true, "已建立事件派送工作階段。", {
            eventResolution: state.eventResolution,
            alreadyStarted: false
        });
    };

    E.dispatchEvent = function (trigger, context = {}) {
        const state = E.getState();
        const session = state?.eventResolution;
        if (!state || !session || session.status === "completed") {
            return E.result(false, "目前沒有可派送的事件。");
        }
        if (session.round !== state.currentRound || session.eventId !== E.getEventResolution()?.eventId) {
            return E.result(false, "事件派送工作階段與目前回合不一致。");
        }
        if (session.status === "waiting" && context.resume !== true) {
            return E.result(true, "事件正在等待玩家處理。", {
                waiting: true,
                eventResolution: session
            });
        }

        const globalKey = getEventResolutionKey(
            session.eventId,
            session.round,
            trigger
        );
        const playerKey = context.playerId == null
            ? null
            : getEventResolutionKey(
                session.eventId,
                session.round,
                trigger,
                context.playerId
            );
        if (
            (context.playerId == null && state.eventEffectsResolved?.includes(globalKey)) ||
            (playerKey && state.eventEffectsResolved?.includes(playerKey))
        ) {
            return E.result(true, "此事件效果已完成，不重複執行。", {
                duplicate: true,
                eventResolution: session
            });
        }

        const eventCard = E.DATA?.find?.(session.eventId);
        const handler = eventHandlers.get(session.eventId) ||
            eventHandlers.get(session.eventType);
        if (!eventCard || !handler) {
            return E.result(true, "此事件目前沒有註冊專屬派送處理器。", {
                handled: false,
                eventResolution: session
            });
        }

        const before = JSON.parse(JSON.stringify(state));
        if (context.skipSnapshot !== true && !E.snapshot()) {
            return E.result(false, "無法建立事件效果操作快照。");
        }

        let result;
        try {
            result = handler(eventCard, {
                state,
                session,
                trigger,
                ...context,
                choices: session.choices
            });
        } catch (error) {
            E.STATE.set(before);
            return E.result(false, "事件效果處理失敗。", { error });
        }

        if (!result || result.success === false) {
            E.STATE.set(before);
            return result || E.result(false, "事件效果處理器未回傳結果。");
        }

        session.trigger = trigger;
        session.updatedAt = new Date().toISOString();
        if (result.summary) session.resultSummary = result.summary;

        if (result.waiting === true) {
            const playerIds = Array.isArray(result.playerIds)
                ? [...new Set(result.playerIds)]
                : [];
            if (playerIds.length === 0) {
                E.STATE.set(before);
                return E.result(false, "事件等待流程沒有指定待處理玩家。");
            }
            session.status = "waiting";
            session.pendingPlayerIds = playerIds;
            session.currentPlayerIndex = 0;
            session.completedPlayerIds = [];
            session.choices = {};
            session.prompt = result.prompt || "請完成目前事件選擇。";
            session.choiceOptions = Array.isArray(result.choices)
                ? result.choices
                : [];
            session.queueKind = result.queueKind || "choice";
            (result.resolvedPlayerIds || []).forEach(playerId => {
                addResolvedKey(
                    state,
                    getEventResolutionKey(session.eventId, session.round, trigger, playerId)
                );
            });
            if (session.queueKind === "mental-card") {
                state.pendingMentalPlayerId = playerIds[0];
                state.pendingMentalReason = `事件 ${session.eventId} 心理干擾`;
                state.pendingMentalCardId = null;
            }
        } else if (result.complete === true) {
            const playerIds = Array.isArray(result.playerIds)
                ? result.playerIds
                : context.playerId == null
                    ? session.completedPlayerIds.slice()
                    : [context.playerId];
            playerIds.forEach(playerId => {
                addResolvedKey(
                    state,
                    getEventResolutionKey(session.eventId, session.round, trigger, playerId)
                );
                if (!session.completedPlayerIds.includes(playerId)) {
                    session.completedPlayerIds.push(playerId);
                }
            });
            const perPlayerTrigger = context.playerId != null && result.eventComplete !== true;
            if (!perPlayerTrigger) {
                addResolvedKey(state, globalKey);
                if (!session.completedTriggers.includes(trigger)) {
                    session.completedTriggers.push(trigger);
                }
            } else {
                session.lastPlayerTrigger = {
                    trigger,
                    playerId: context.playerId,
                    completed: true,
                    updatedAt: new Date().toISOString()
                };
            }
            session.status = result.eventComplete === true ? "completed" : "active";
            session.pendingPlayerIds = [];
            session.currentPlayerIndex = 0;
            session.prompt = null;
            session.choiceOptions = [];
            session.queueKind = null;
        }

        if (!commitEventResolution(result.message || null, context.deferSave === true)) {
            E.STATE.set(before);
            return E.result(false, "事件效果存檔失敗，已回復操作前狀態。");
        }

        return E.result(true, result.message || "事件派送狀態已更新。", {
            handled: true,
            waiting: session.status === "waiting",
            complete: result.complete === true,
            eventResolution: session,
            details: result
        });
    };

    E.beginEventPlayerQueue = function ({
        eventId,
        trigger,
        playerIds,
        prompt,
        choices = [],
        queueKind = "choice",
        deferSave = false
    } = {}) {
        const state = E.getState();
        const session = state?.eventResolution;
        if (
            !session || session.eventId !== eventId ||
            session.round !== state.currentRound ||
            !Array.isArray(playerIds) || playerIds.length === 0 ||
            typeof trigger !== "string"
        ) {
            return E.result(false, "事件玩家隊列資料不正確。");
        }
        if (session.status === "waiting") {
            if (session.trigger !== trigger || session.queueKind !== queueKind) {
                return E.result(false, "目前已有不同的事件玩家隊列正在處理。");
            }
            return E.result(true, "事件玩家隊列已存在。", {
                alreadyWaiting: true,
                eventResolution: session
            });
        }

        const triggerKey = getEventResolutionKey(eventId, session.round, trigger);
        if (
            session.completedTriggers.includes(trigger) ||
            state.eventEffectsResolved?.includes(triggerKey)
        ) {
            return E.result(true, "此事件觸發流程已完成。", {
                alreadyCompleted: true,
                eventResolution: session
            });
        }

        session.status = "waiting";
        session.trigger = trigger;
        session.pendingPlayerIds = [...new Set(playerIds)];
        session.currentPlayerIndex = 0;
        session.completedPlayerIds = [];
        session.choices = {};
        session.prompt = prompt || "請依序完成事件處理。";
        session.choiceOptions = Array.isArray(choices) ? choices : [];
        session.queueKind = queueKind;
        session.updatedAt = new Date().toISOString();
        if (queueKind === "mental-card") {
            state.pendingMentalPlayerId = session.pendingPlayerIds[0];
            state.pendingMentalReason = `事件 ${eventId} 心理干擾`;
            state.pendingMentalCardId = null;
        }

        if (!commitEventResolution(null, deferSave)) {
            return E.result(false, "事件玩家隊列存檔失敗，已回復操作前狀態。");
        }
        return E.result(true, "已建立事件玩家處理隊列。", {
            eventResolution: session
        });
    };

    E.completeEventPlayer = function (playerId, options = {}) {
        const state = E.getState();
        const session = state?.eventResolution;
        if (!session || session.status !== "waiting") {
            return E.result(false, "目前沒有等待中的事件玩家隊列。");
        }
        const currentPlayerId = session.pendingPlayerIds[session.currentPlayerIndex];
        if (Number(currentPlayerId) !== Number(playerId)) {
            return E.result(false, "事件處理順序與目前玩家不一致。");
        }

        const key = getEventResolutionKey(
            session.eventId,
            session.round,
            session.trigger,
            playerId
        );
        if (state.eventEffectsResolved?.includes(key)) {
            return E.result(false, "這名玩家的事件效果已完成，不可重複處理。");
        }

        addResolvedKey(state, key);
        session.completedPlayerIds.push(playerId);
        session.currentPlayerIndex++;
        session.updatedAt = new Date().toISOString();

        const allComplete = session.currentPlayerIndex >= session.pendingPlayerIds.length;
        if (allComplete) {
            addResolvedKey(
                state,
                getEventResolutionKey(session.eventId, session.round, session.trigger)
            );
            if (!session.completedTriggers.includes(session.trigger)) {
                session.completedTriggers.push(session.trigger);
            }
            session.status = options.eventComplete === true
                ? "completed"
                : "active";
            if (options.eventComplete === true) {
                session.completedAt = new Date().toISOString();
            }
            session.pendingPlayerIds = [];
            session.currentPlayerIndex = 0;
            session.prompt = null;
            session.choiceOptions = [];
            session.queueKind = null;
            state.pendingMentalPlayerId = null;
            state.pendingMentalReason = null;
            state.pendingMentalCardId = null;
        } else if (session.queueKind === "mental-card") {
            state.pendingMentalPlayerId =
                session.pendingPlayerIds[session.currentPlayerIndex];
            state.pendingMentalReason = `事件 ${session.eventId} 心理干擾`;
            state.pendingMentalCardId = null;
        }

        if (!commitEventResolution(options.message || null, options.deferSave === true)) {
            return E.result(false, "事件玩家完成狀態存檔失敗，已回復操作前狀態。");
        }
        return E.result(true, "事件玩家處理完成。", {
            allComplete,
            nextPlayerId: allComplete
                ? null
                : session.pendingPlayerIds[session.currentPlayerIndex],
            eventResolution: session
        });
    };

    E.completeEventTrigger = function (trigger, options = {}) {
        const state = E.getState();
        const session = state?.eventResolution;
        if (!session || session.status === "completed") {
            return E.result(false, "目前沒有可完成的事件觸發流程。");
        }
        if (session.status === "waiting") {
            return E.result(false, "事件仍有玩家尚未完成處理。");
        }
        const triggerKey = getEventResolutionKey(session.eventId, session.round, trigger);
        if (
            session.completedTriggers.includes(trigger) ||
            state.eventEffectsResolved?.includes(triggerKey)
        ) {
            return E.result(true, "事件觸發流程已完成。", {
                alreadyCompleted: true,
                eventResolution: session
            });
        }
        addResolvedKey(state, triggerKey);
        if (!session.completedTriggers.includes(trigger)) {
            session.completedTriggers.push(trigger);
        }
        session.trigger = trigger;
        session.updatedAt = new Date().toISOString();
        if (!commitEventResolution(options.message || null, options.deferSave === true)) {
            return E.result(false, "事件完成紀錄存檔失敗，已回復操作前狀態。");
        }
        return E.result(true, "事件觸發流程完成。", {
            eventResolution: session
        });
    };

    E.submitEventChoice = function (playerId, choice) {
        const state = E.getState();
        const session = state?.eventResolution;
        if (!session || session.status !== "waiting") {
            return E.result(false, "目前沒有等待中的事件選擇。");
        }
        const currentPlayerId = session.pendingPlayerIds[session.currentPlayerIndex];
        if (Number(currentPlayerId) !== Number(playerId)) {
            return E.result(false, "目前不是這名玩家的事件選擇順序。");
        }
        if (Object.prototype.hasOwnProperty.call(session.choices, playerId)) {
            return E.result(false, "這名玩家已完成目前事件選擇。");
        }
        if (
            session.choiceOptions.length > 0 &&
            !session.choiceOptions.some(option =>
                String(typeof option === "object" ? option.value : option) === String(choice)
            )
        ) {
            return E.result(false, "事件選擇不在允許的選項內。");
        }

        const before = JSON.parse(JSON.stringify(state));
        session.choices[playerId] = choice;
        session.completedPlayerIds.push(playerId);
        session.currentPlayerIndex++;
        session.updatedAt = new Date().toISOString();
        const allComplete = session.currentPlayerIndex >= session.pendingPlayerIds.length;
        if (allComplete) {
            session.status = "active";
            session.pendingPlayerIds = [];
            session.currentPlayerIndex = 0;
        }
        if (!E.commit(`玩家 ${playerId} 已提交事件選擇。`)) {
            E.STATE.set(before);
            return E.result(false, "事件選擇存檔失敗，已回復操作前狀態。");
        }

        const savedSession = E.getEventResolution();
        if (allComplete) {
            const dispatched = E.dispatchEvent(savedSession.trigger, {
                resume: true,
                choices: savedSession.choices
            });
            if (!dispatched.success) return dispatched;
        }
        return E.result(true, "事件選擇已儲存。", {
            allComplete,
            eventResolution: E.getEventResolution()
        });
    };

    E.completeEventResolution = function (message = null) {
        const session = E.getEventResolution();
        if (!session) return E.result(false, "目前沒有事件工作階段。");
        if (session.status === "completed") {
            return E.result(true, "事件已完成。", { alreadyCompleted: true });
        }
        if (session.status === "waiting") {
            return E.result(false, "事件仍有玩家尚未完成處理。");
        }
        session.status = "completed";
        session.completedAt = new Date().toISOString();
        if (!E.commit(message)) {
            return E.result(false, "事件完成狀態存檔失敗，已回復操作前狀態。");
        }
        return E.result(true, message || "事件處理完成。", {
            eventResolution: E.getEventResolution()
        });
    };

    E.resumeEventResolution = function () {
        const session = E.getEventResolution();
        if (!session) return E.result(true, "目前沒有待恢復的事件。", { handled: false });
        if (session.status === "waiting") {
            return E.result(true, "已恢復待處理事件。", {
                waiting: true,
                eventResolution: session
            });
        }
        if (session.status === "completed") {
            return E.result(true, "事件已完成。", {
                complete: true,
                eventResolution: session
            });
        }
        if (
            session.status === "active" &&
            session.lastPlayerTrigger?.completed === true &&
            session.lastPlayerTrigger.trigger === session.trigger
        ) {
            return E.result(true, "已恢復事件工作階段；上一位玩家的事件行動已完成。", {
                handled: true,
                eventResolution: session
            });
        }
        return E.dispatchEvent(session.trigger || "onReveal", { resume: true });
    };

    function eventPlayerHasActed(player, round) {
        const nonTurnActions = [
            "使用道具", "事件結算", "使用特殊能力", "角色能力",
            "心理干擾", "心理干擾效果"
        ];
        return (player.actions || []).some(action =>
            action.round === round && !nonTurnActions.includes(action.action)
        );
    }

    function eventPlayerCanExplore(player) {
        return !(player.mentalEffects || []).some(effect =>
            effect.effect?.type === "restrict-actions" &&
            effect.effect.blockedActions?.includes("explore")
        );
    }

    function completeEventResult(summary, eventComplete = true, playerIds = []) {
        return {
            success: true,
            complete: true,
            eventComplete,
            playerIds,
            summary,
            message: summary
        };
    }

    function registerEvent01() {
        E.registerEventHandler("EVENT-01", (card, context) => {
            const { state, session, choices } = context;
            const actorId = session.pendingPlayerIds[0] ?? session.completedPlayerIds[0];
            const selected = choices?.[actorId];
            if (!selected) {
                const availableClues = (E.DATA.clues || []).filter(clue =>
                    clue.category === "線索卡" && clue.confirmed &&
                    !(state.usedClues || []).includes(clue.id)
                );
                const options = [{ value: "none", label: "不開門｜不取得卡牌、不扣精神、不消耗行動" }];
                state.players.filter(player =>
                    player.location === "老屋" && !player.escaped &&
                    !eventPlayerHasActed(player, state.currentRound) &&
                    eventPlayerCanExplore(player)
                ).forEach(player => availableClues.forEach(clue => options.push({
                    value: `open:${player.id}:${clue.id}`,
                    label: `開門調查｜${player.name}｜取得 ${clue.id} ${clue.name}`
                })));
                return {
                    success: true,
                    waiting: true,
                    playerIds: [state.players[0].id],
                    prompt: `${card.name}：選擇不開門，或指定老屋玩家並登記實際取得的未使用線索卡。`,
                    choices: options,
                    queueKind: "event-choice"
                };
            }

            if (selected === "none") {
                return completeEventResult("選擇不開門：沒有取得卡牌、不扣精神值，也不消耗行動。");
            }

            const [, rawPlayerId, clueId] = String(selected).split(":");
            const player = E.getPlayer(rawPlayerId);
            const clue = E.DATA.find(clueId);
            if (
                !player || player.location !== "老屋" || player.escaped ||
                eventPlayerHasActed(player, state.currentRound) ||
                !eventPlayerCanExplore(player) ||
                !clue || clue.category !== "線索卡" || !clue.confirmed ||
                state.usedClues?.includes(clueId)
            ) return E.result(false, "EVENT-01 選擇的玩家或線索卡已不符合條件。");

            const collected = E.collectClue(player.id, clueId, { skipCommit: true });
            if (!collected.success) return collected;
            if (!Array.isArray(state.usedClues)) state.usedClues = [];
            state.usedClues.push(clueId);
            const sanity = E.applyEventSanityLoss(
                player.id, 1, card.id, "三次敲門：調查開門",
                { skipSnapshot: true, skipSave: true, skipLog: true }
            );
            if (!sanity.success) return sanity;
            player.actions.push({
                round: state.currentRound,
                action: "事件行動",
                eventId: card.id,
                choice: "investigate",
                place: "老屋",
                cardIds: [clueId],
                sanityLoss: sanity.actualLoss
            });
            return completeEventResult(
                `${player.name} 開門調查並取得「${clue.name}」，精神值減少 ${sanity.actualLoss} 點，已消耗本回合行動。`,
                true,
                [player.id]
            );
        });
    }

    function registerEvent02() {
        E.registerEventHandler("EVENT-02", (card, context) => {
            const { state, session, choices } = context;
            const rule = state.hiddenRules?.find(item => item.id === "RULE-01");
            const verified = rule?.verified === true ||
                state.verifiedRules?.includes("RULE-01");
            if (!verified) {
                return completeEventResult(
                    `RULE-01 尚未驗證；${state.players.map(player => `${player.name}：尚未驗證`).join("；")}。未扣精神值、未抽心理干擾卡。`,
                    true,
                    state.players.map(player => player.id)
                );
            }
            if (!choices || Object.keys(choices).length === 0) {
                return {
                    success: true,
                    waiting: true,
                    playerIds: state.players.map(player => player.id),
                    prompt: "逐位確認玩家是否遵守 RULE-01。選擇「未遵守」會扣除 1 點精神值。",
                    choices: [
                        { value: "complied", label: "遵守｜不受影響" },
                        { value: "violated", label: "未遵守｜精神值 -1" }
                    ],
                    queueKind: "event-choice"
                };
            }
            const mentalPlayerIds = [];
            const resultLines = [];
            const processedPlayerIds = [];
            for (const player of state.players) {
                const status = choices[player.id];
                if (status !== "violated") {
                    processedPlayerIds.push(player.id);
                    resultLines.push(`${player.name}：遵守，不受影響。`);
                    continue;
                }
                const sanity = E.applyEventSanityLoss(
                    player.id, 1, card.id, "未遵守 RULE-01",
                    { skipSnapshot: true, skipSave: true, skipLog: true }
                );
                if (!sanity.success) return sanity;
                resultLines.push(`${player.name}：未遵守，精神值 -${sanity.actualLoss}（目前 ${player.sanity}）。`);
                if (player.sanity <= 2) mentalPlayerIds.push(player.id);
                else processedPlayerIds.push(player.id);
            }
            const summary = resultLines.join(" ");
            if (mentalPlayerIds.length) {
                return {
                    success: true,
                    waiting: true,
                    playerIds: mentalPlayerIds,
                    prompt: `${summary} 符合條件的玩家依序抽取並執行心理干擾卡。`,
                    choices: [],
                    queueKind: "mental-card",
                    resolvedPlayerIds: processedPlayerIds,
                    summary
                };
            }
            return completeEventResult(
                `${summary} 沒有玩家需要抽取心理干擾卡。`,
                true,
                processedPlayerIds
            );
        });
    }

    function registerEvent07() {
        E.registerEventHandler("EVENT-07", (card, context) => {
            const { state, trigger } = context;
            if (trigger !== "onReveal") {
                return E.result(false, "EVENT-07 只在事件卡翻開時處理。");
            }

            const eligiblePlayers = state.players.filter(player =>
                Number.isFinite(Number(player.sanity)) &&
                Number(player.sanity) <= 2
            );

            if (eligiblePlayers.length === 0) {
                return completeEventResult(
                    "沒有精神值低於或等於 2 點的玩家；EVENT-07 正常結束。"
                );
            }

            return {
                success: true,
                waiting: true,
                playerIds: eligiblePlayers.map(player => player.id),
                prompt: "所有精神值低於或等於 2 點的玩家，依序各抽取一張心理干擾卡並執行效果。",
                choices: [],
                queueKind: "mental-card",
                summary: `共 ${eligiblePlayers.length} 位玩家符合心理干擾卡條件。`
            };
        });
    }

    function registerEvent10() {
        E.registerEventHandler("EVENT-10", (card, context) => {
            const { state, session, choices } = context;
            const rule = state.hiddenRules?.find(item => item.id === "RULE-10");
            const verified = rule?.verified === true ||
                state.verifiedRules?.includes("RULE-10");

            // 已驗證的正式規則不受本次事件影響。
            if (verified) {
                return completeEventResult(
                    "RULE-10 已驗證，EVENT-10 不執行效果。",
                    true,
                    state.players.map(player => player.id)
                );
            }

            // 首先保存主持人對本次事件的真／假判定；不改動 RULE-10 資料。
            if (typeof session.event10Judgment !== "boolean") {
                const hostId = session.pendingPlayerIds[0] ?? state.players[0]?.id;
                const judgment = choices?.[hostId];
                if (judgment !== "true" && judgment !== "false") {
                    return {
                        success: true,
                        waiting: true,
                        playerIds: hostId == null ? [] : [hostId],
                        prompt: "主持人請判定本次事件中的指引為真規則或假規則。此判定只用於 EVENT-10，不會驗證 RULE-10。",
                        choices: [
                            { value: "true", label: "真規則" },
                            { value: "false", label: "假規則" }
                        ],
                        queueKind: "event-choice"
                    };
                }
                session.event10Judgment = judgment === "true";
            }

            // 主持人判定保存後，所有玩家各自選擇是否跟隨。
            const playerChoices = state.players.map(player => choices?.[player.id]);
            if (playerChoices.some(choice => choice !== "follow" && choice !== "not-follow")) {
                return {
                    success: true,
                    waiting: true,
                    playerIds: state.players.map(player => player.id),
                    prompt: "請逐位選擇是否跟隨陌生人的指引。",
                    choices: [
                        { value: "follow", label: "跟隨陌生人" },
                        { value: "not-follow", label: "不跟隨" }
                    ],
                    queueKind: "event-choice"
                };
            }

            const resultLines = [];
            for (const player of state.players) {
                const followed = choices[player.id] === "follow";
                const violated = session.event10Judgment ? followed : !followed;
                if (!violated) {
                    resultLines.push(`${player.name}：未受影響。`);
                    continue;
                }
                const sanity = E.applyEventSanityLoss(
                    player.id,
                    1,
                    card.id,
                    "EVENT-10 未依本次判定選擇指引",
                    { skipSnapshot: true, skipSave: true, skipLog: true }
                );
                if (!sanity.success) return sanity;
                resultLines.push(`${player.name}：精神 -${sanity.actualLoss}，目前 ${player.sanity}。`);
            }

            session.event10PlayerChoices = { ...choices };
            return completeEventResult(
                `${session.event10Judgment ? "主持人判定為真規則" : "主持人判定為假規則"}。${resultLines.join(" ")}`,
                true,
                state.players.map(player => player.id)
            );
        });
    }

    function registerEvent11() {
        E.registerEventHandler("EVENT-11", (card, context) => {
            const { state, session, trigger } = context;
            if (trigger !== "onReveal") {
                return E.result(false, "EVENT-11 只在事件卡翻開時處理。");
            }

            // 保存翻開當下的公開結果，之後續接時直接使用這份快照。
            if (!Array.isArray(session.event11PublicClues)) {
                session.event11PublicClues = state.players.map(player => {
                    const clues = (Array.isArray(player.clues) ? player.clues : [])
                        .map(clueId => E.DATA.find(clueId))
                        .filter(clue =>
                            clue?.category === "線索卡"
                        )
                        .map(clue => ({ id: clue.id, name: clue.name }));
                    return {
                        playerId: player.id,
                        playerName: player.name,
                        clues
                    };
                });
            }

            const eligiblePlayers = state.players.filter(player =>
                Number.isFinite(Number(player.sanity)) &&
                Number(player.sanity) <= 2
            );
            session.event11EligiblePlayerIds = eligiblePlayers.map(player => player.id);

            const publicSummary = session.event11PublicClues
                .map(entry => entry.clues.length
                    ? `${entry.playerName} 公開線索卡名稱：${entry.clues.map(clue => clue.name).join("、")}。`
                    : `${entry.playerName} 目前沒有持有線索卡。`)
                .join(" ");

            if (eligiblePlayers.length === 0) {
                return completeEventResult(
                    `${publicSummary} 沒有精神值低於或等於 2 點的玩家；EVENT-11 正常結束。`,
                    true,
                    state.players.map(player => player.id)
                );
            }

            return {
                success: true,
                waiting: true,
                playerIds: eligiblePlayers.map(player => player.id),
                prompt: `${publicSummary} 接著由精神值低於或等於 2 點的玩家依序抽取並執行一張心理干擾卡。`,
                choices: [],
                queueKind: "mental-card",
                summary: publicSummary
            };
        });
    }

    function registerEvent12() {
        E.registerEventHandler("EVENT-12", (card, context) => {
            const { state, session, trigger } = context;

            if (trigger === "onReveal") {
                session.event12Pending = true;
                session.event12Resolved = false;
                session.event12EffectApplied = false;
                session.event12Skipped = false;
                return completeEventResult(
                    "EVENT-12 已記錄；效果將在本回合逃離判定完成後處理。",
                    false,
                    state.players.map(player => player.id)
                );
            }

            if (trigger !== "roundEnd") {
                return E.result(false, "EVENT-12 只在本回合結束時結算。");
            }

            if (!session.event12Pending) {
                return E.result(false, "EVENT-12 尚未進入本回合結算。");
            }

            if (session.event12Resolved) {
                return {
                    ...completeEventResult("EVENT-12 已完成結算。", true, state.players.map(player => player.id)),
                    eventComplete: true
                };
            }

            if (state.gameStatus === "won") {
                session.event12Resolved = true;
                session.event12Skipped = true;
                session.event12EffectApplied = false;
                session.event12Outcome = "escaped";
                return {
                    ...completeEventResult("全隊已成功逃離；EVENT-12 不扣除精神值。", true, state.players.map(player => player.id)),
                    eventComplete: true
                };
            }

            for (const player of state.players) {
                const sanity = Number(player.sanity);
                player.sanity = Math.max(0, (Number.isFinite(sanity) ? sanity : 0) - 1);
            }

            session.event12Resolved = true;
            session.event12Skipped = false;
            session.event12EffectApplied = true;
            session.event12Outcome = "countdown";
            return {
                ...completeEventResult("本回合全隊未成功逃離；所有玩家精神值各減少 1 點（最低為 0）。", true, state.players.map(player => player.id)),
                eventComplete: true
            };
        });
    }

    function registerEvent05() {
        E.registerEventHandler("EVENT-05", (card, context) => {
            const { state, session, choices } = context;
            const actorId = session.pendingPlayerIds[0] ?? session.completedPlayerIds[0];
            const selected = choices?.[actorId];
            if (!selected) {
                const options = [{ value: "none", label: "無人調查｜隨機一名玩家精神值 -1" }];
                state.players.filter(player =>
                    !player.escaped && !eventPlayerHasActed(player, state.currentRound)
                ).forEach(player => options.push({
                    value: `investigate:${player.id}`,
                    label: `選擇玩家調查｜${player.name}｜消耗本回合行動`
                }));
                return {
                    success: true,
                    waiting: true,
                    playerIds: [state.players[0].id],
                    prompt: "全隊選擇一名尚未行動的玩家調查，或選擇無人調查。",
                    choices: options,
                    queueKind: "event-choice"
                };
            }
            if (String(selected).startsWith("investigate:")) {
                const player = E.getPlayer(String(selected).split(":")[1]);
                if (!player || player.escaped || eventPlayerHasActed(player, state.currentRound)) {
                    return E.result(false, "EVENT-05 指定玩家已無法消耗本回合行動。");
                }
                player.actions.push({
                    round: state.currentRound,
                    action: "事件行動",
                    eventId: card.id,
                    choice: "investigate"
                });
                return completeEventResult(`${player.name} 調查同伴的異常舉動，消耗本回合行動；全隊不受懲罰。`, true, [player.id]);
            }
            const target = state.players[Math.floor(Math.random() * state.players.length)];
            session.randomPenaltyPlayerId = target.id;
            const sanity = E.applyEventSanityLoss(
                target.id, 1, card.id, "無人調查同伴的異常舉動",
                { skipSnapshot: true, skipSave: true, skipLog: true }
            );
            if (!sanity.success) return sanity;
            return completeEventResult(
                `無人調查；隨機選中 ${target.name}，精神值減少 ${sanity.actualLoss} 點（目前 ${target.sanity}）。`,
                true,
                [target.id]
            );
        });
    }

    function availableClueCards(state) {
        const used = new Set(state.usedClues || []);
        return (E.DATA.clues || []).filter(card =>
            card.category === "線索卡" && card.confirmed && !used.has(card.id)
        );
    }

    function registerEvent04() {
        E.registerEventHandler("EVENT-04", (card, context) => {
            const { state, session, trigger, playerId, place } = context;
            if (trigger === "onReveal") {
                return completeEventResult(
                    "重複路口生效：山徑探索必須在該次探索中消耗 ITEM-05 紅線；CLUE-08 不符合條件。",
                    false
                );
            }
            if (trigger !== "onExplore" || place !== "山徑") {
                return E.result(false, "EVENT-04 只處理本回合山徑探索。");
            }
            const player = E.getPlayer(playerId);
            if (!player?.items?.includes("ITEM-05")) {
                return E.result(false, "EVENT-04 山徑探索需要持有 ITEM-05 紅線；破碎的路標不能代替紅線。移動仍可進行。", {
                    requiresRedLine: true
                });
            }
            const consumed = E.consumeItem(playerId, "ITEM-05");
            if (!consumed.success) return consumed;
            if (!Array.isArray(state.usedItems)) state.usedItems = [];
            if (!state.usedItems.includes("ITEM-05")) state.usedItems.push("ITEM-05");
            session.lastPlayerResult = {
                playerId,
                eventId: card.id,
                consumedItemId: "ITEM-05",
                place,
                round: state.currentRound
            };
            return {
                success: true,
                complete: true,
                summary: `${player.name} 在山徑探索時消耗 ITEM-05 紅線。`,
                message: `${player.name} 在山徑探索時消耗 ITEM-05 紅線。`
            };
        });
    }

    function event06CluePool(state) {
        return availableClueCards(state);
    }

    E.getEvent06CandidateClues = function () {
        const state = E.getState();
        return state ? event06CluePool(state) : [];
    };

    function registerEvent06() {
        E.registerEventHandler("EVENT-06", (card, context) => {
            const { state, session, trigger, playerId, cardId, place } = context;
            if (trigger === "onReveal") {
                return completeEventResult(
                    "EVENT-06 上一個地點為山徑的玩家符合資格；主持人可選擇一名玩家及一張未取得線索卡。",
                    false
                );
            }
            if (trigger !== "onExplore") return E.result(false, "EVENT-06 只能在探索時處理。");
            const player = E.getPlayer(playerId);
            if (
                !player || player.previousRoundLocation !== "山徑"
            ) return E.result(false, "EVENT-06 只有上回合結束時位於山徑的玩家符合資格。");
            const savedChoice = session.choices?.[`EVENT-06:${playerId}`];
            if (
                Number(session.choices?.event06SelectedPlayerId) !== Number(playerId) ||
                savedChoice?.playerId == null ||
                Number(savedChoice.playerId) !== Number(playerId) ||
                savedChoice.cardId !== cardId ||
                savedChoice.place !== place
            ) {
                return E.result(false, "EVENT-06 的玩家、地點或卡牌選擇與已保存的主持人選擇不一致，請重新確認。");
            }
            const pool = event06CluePool(state);
            if (!pool.length) return E.result(false, "EVENT-06 沒有尚未取得的線索卡。");
            if (!pool.some(clue => clue.id === cardId)) {
                return E.result(false, "EVENT-06 只能選擇一張尚未取得的線索卡。");
            }
            session.lastPlayerResult = {
                playerId,
                eventId: card.id,
                cardId,
                place,
                round: state.currentRound
            };
            return {
                success: true,
                complete: true,
                summary: `${player.name} 依上回合山徑位置資格，在 EVENT-06 取得一張線索卡：${cardId}。`,
                message: `${player.name} 依上回合山徑位置資格，在 EVENT-06 取得一張線索卡：${cardId}。`
            };
        });
    }

    function event09ClueCards(state) {
        const clues = availableClueCards(state);
        const escape = clues.filter(card => card.event09Type === "escape-required");
        if (escape.length) return { priority: "escape", cards: escape };
        const general = clues.filter(card => card.event09Type === "general");
        return { priority: "general", cards: general };
    }

    function registerEvent09() {
        E.registerEventHandler("EVENT-09", (card, context) => {
            const { state, session, trigger, playerId, place, cardId } = context;
            if (trigger === "onReveal") {
                return completeEventResult(
                    "散落的紙條生效：老屋或舊檔案室探索時，先取得未拿取的逃命必要線索；CLUE-06、CLUE-07 都已取得後，才可取得其他一般線索。",
                    false
                );
            }
            if (trigger !== "onExplore") return E.result(false, "EVENT-09 只能在探索時處理。");
            const player = E.getPlayer(playerId);
            if (!player || !["老屋", "舊檔案室"].includes(player.location) || place !== player.location) {
                return E.result(false, "EVENT-09 只有目前位於老屋或舊檔案室的玩家可以探索。");
            }
            const pool = event09ClueCards(state);
            if (!pool.cards.length) {
                return E.result(false, "EVENT-09 沒有剩餘可取得的逃命線索或一般線索。");
            }
            if (!pool.cards.some(clue => clue.id === cardId)) {
                return E.result(false, pool.priority === "escape"
                    ? "EVENT-09 必須優先取得尚未被拿走的逃命線索卡。"
                    : "EVENT-09 的逃命必要線索已全部取得；請選擇尚未取得的一般線索卡。"
                );
            }
            session.lastPlayerResult = {
                playerId,
                eventId: card.id,
                cardId,
                category: pool.priority,
                place,
                round: state.currentRound
            };
            return {
                success: true,
                complete: true,
                summary: `${player.name} 在${place}依 EVENT-09 取得 ${cardId}。`
            };
        });
    }

    registerEvent01();
    registerEvent02();
    registerEvent07();
    registerEvent10();
    registerEvent11();
    registerEvent12();
    registerEvent05();
    registerEvent04();
    registerEvent06();
    registerEvent09();

    console.log("NIGHT ROAD 事件效果模組載入完成。");

})();

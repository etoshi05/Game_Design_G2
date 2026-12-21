/* ==========================================
   NIGHT ROAD｜心理干擾系統
   檔案：play-mental.js

   負責功能：
   1. 判斷是否觸發心理干擾
   2. 每回合限制抽取一次
   3. 主持人登記實體心理干擾卡
   4. 執行心理干擾卡效果
   5. MIND-06 公開線索並扣除精神值
   6. 管理本回合心理干擾狀態

   注意：
   精神值損失完成後，需由精神值效果模組呼叫
   P.triggerMentalInterference()。
========================================== */

(() => {
    "use strict";

    const P = window.NIGHTROAD_PLAY;

    if (!P) {
        console.error("NIGHTROAD_PLAY 尚未載入。");
        return;
    }


    /* ==========================================
       初始化心理干擾資料
    ========================================== */

    P.initMentalData = function () {
        if (!P.gameData) return;

        if (!Array.isArray(P.gameData.usedMentalCards)) {
            P.gameData.usedMentalCards = [];
        }
        if (P.gameData.pendingMentalCardId === undefined) {
            P.gameData.pendingMentalCardId = null;
        }
        P.gameData.players.forEach(player => {
            if (!Array.isArray(player.mentalEffects)) {
                player.mentalEffects = [];
            }

            if (player.mentalDrawnRound === undefined) {
                player.mentalDrawnRound = null;
            }
        });
    };


    /* ==========================================
       取得心理干擾卡
    ========================================== */

    P.getMentalCard = function (cardId) {
        return P.DATA.mental.find(
            card => card.id === cardId
        ) || null;
    };


    /* ==========================================
       判斷玩家本回合是否已抽過
    ========================================== */

    P.hasDrawnMentalCard = function (player) {
        if (!player) return true;

        return player.mentalDrawnRound ===
            P.gameData.currentRound;
    };


    /* ==========================================
       舊版即時觸發停用

       心理干擾統一在下一回合開始時檢查，
       精神值變動時不會立即觸發。
    ========================================== */

    P.triggerMentalInterference = function () {
        return false;
    };

    /* ---------- 事件卡可呼叫的多人心理干擾入口 ---------- */

    P.startEventMentalChecks = function (eventId, message = "請依序登記心理干擾卡。") {
        const session = P.EFFECTS.getEventResolution();
        if (
            !P.gameData || !session || session.eventId !== eventId ||
            session.round !== P.gameData.currentRound
        ) {
            return false;
        }

        if (session.status === "waiting" && session.queueKind === "mental-card") {
            const player = P.STATE.getPlayer(
                session.pendingPlayerIds[session.currentPlayerIndex]
            );
            if (player) P.renderMentalPicker(player);
            return true;
        }
        if (session.status === "waiting") return false;

        const resolvedKeys = P.gameData.eventEffectsResolved || [];
        const triggerKey = `${eventId}-ROUND-${session.round}-TRIGGER-mental`;
        if (
            session.completedTriggers?.includes("mental") ||
            resolvedKeys.includes(triggerKey)
        ) {
            return true;
        }
        const eligiblePlayers = P.gameData.players.filter(player =>
            Number(player.sanity) <= 2 &&
            !resolvedKeys.includes(
                `${eventId}-ROUND-${session.round}-TRIGGER-mental-PLAYER-${player.id}`
            )
        );

        if (eligiblePlayers.length === 0) {
            const completed = P.EFFECTS.completeEventTrigger("mental", {
                deferSave: true,
                message
            });
            if (!completed.success || !P.save()) {
                P.gameData = P.STATE.get();
                return false;
            }
            P.gameData = P.STATE.get();
            return true;
        }

        const queued = P.EFFECTS.beginEventPlayerQueue({
            eventId,
            trigger: "mental",
            playerIds: eligiblePlayers.map(player => player.id),
            prompt: message,
            queueKind: "mental-card",
            deferSave: true
        });
        if (!queued.success) return false;

        P.queueLog(`${eventId}：${message}`);
        if (!P.save()) {
            P.gameData = P.STATE.get();
            return false;
        }
        P.gameData = P.STATE.get();
        P.renderMentalPicker(
            P.STATE.getPlayer(eligiblePlayers[0].id)
        );
        return true;
    };

    P.advanceEventMentalQueue = function (playerId, message = null) {
        const session = P.EFFECTS.getEventResolution();
        if (!session || session.queueKind !== "mental-card") return false;

        const completed = P.EFFECTS.completeEventPlayer(playerId, {
            deferSave: true
        });
        if (!completed.success) return false;
        if (message) P.queueLog(message);
        if (!P.save()) {
            P.gameData = P.STATE.get();
            return false;
        }

        P.gameData = P.STATE.get();
        if (!completed.allComplete) {
            P.renderMentalPicker(
                P.STATE.getPlayer(completed.nextPlayerId)
            );
        }
        return true;
    };

        /* ==========================================
       新回合心理干擾檢查

       1. 找出精神值 <= 2 的玩家
       2. 建立依序抽卡名單
       3. 一次只處理一位玩家
       4. 全部完成後才進入事件階段
    ========================================== */

    P.startNewRoundMentalChecks = function () {
        if (!P.gameData || P.isGameEnded()) return false;

        P.initMentalData();

        const eligiblePlayers = P.gameData.players.filter(
            player => Number(player.sanity) <= 2
        );

        // 建立本回合心理干擾抽卡隊列
        P.gameData.mentalDrawQueue = eligiblePlayers.map(
            player => player.id
        );

        P.gameData.mentalDrawQueueIndex = 0;

        // 標記符合條件的玩家本回合已進入抽卡流程
        eligiblePlayers.forEach(player => {
            player.mentalDrawnRound =
                P.gameData.currentRound;
        });

        P.gameData.pendingMentalPlayerId = null;
        P.gameData.pendingMentalReason = null;

        if (!P.save()) {
            return false;
        }

        P.processNextMentalDraw();

        return true;
    };


    /* ==========================================
       處理下一位需要抽心理干擾卡的玩家
    ========================================== */

    P.processNextMentalDraw = function () {
        if (!P.gameData) return false;

        const queue = P.gameData.mentalDrawQueue || [];
        const index = Number(
            P.gameData.mentalDrawQueueIndex || 0
        );

        // 所有玩家都完成抽卡
        if (index >= queue.length) {
            P.finishNewRoundMentalChecks();
            return true;
        }

        const playerId = queue[index];

        const player = P.STATE.getPlayer(playerId);

        if (!player) {
            P.gameData.mentalDrawQueueIndex = index + 1;
            P.processNextMentalDraw();
            return true;
        }

        P.gameData.pendingMentalPlayerId = player.id;
        P.gameData.pendingMentalReason =
            "新回合開始時精神值不高於 2";

        P.gameData = P.STATE.get();

        P.queueLog(`${player.name} 精神值為 ${player.sanity}，需要抽取本回合的心理干擾卡。`);

        if (!P.save()) {
            return false;
        }

        P.renderMentalPicker(player);

        return true;
    };


    /* ==========================================
       完成目前玩家的心理干擾
       接著處理隊列中的下一位玩家
    ========================================== */

    P.advanceMentalDrawQueue = function () {
        if (!P.gameData) return false;

        const queue = P.gameData.mentalDrawQueue;

        if (!Array.isArray(queue)) {
            return false;
        }

        const index = Number(
            P.gameData.mentalDrawQueueIndex || 0
        );

        // 確認目前仍有尚未處理的玩家
        if (index >= queue.length) {
            P.finishNewRoundMentalChecks();
            return true;
        }

        // 推進至下一位玩家
        P.gameData.mentalDrawQueueIndex = index + 1;

        P.gameData.pendingMentalPlayerId = null;
        P.gameData.pendingMentalReason = null;

        if (!P.save()) {
            return false;
        }

        P.gameData = P.STATE.get();

        P.processNextMentalDraw();

        return true;
    };


    /* ==========================================
       新回合心理干擾全部完成
       正式進入事件階段
    ========================================== */

    P.finishNewRoundMentalChecks = function () {
        if (!P.gameData) return false;

        P.gameData.pendingMentalPlayerId = null;
        P.gameData.pendingMentalReason = null;

        P.gameData.mentalDrawQueue = [];
        P.gameData.mentalDrawQueueIndex = 0;

        P.gameData.currentPhase = "event";

        P.gameData = P.STATE.get();

        P.queueLog(`第 ${P.gameData.currentRound} 回合心理干擾檢查完成，進入事件階段。`);

        if (!P.save()) {
            return false;
        }

        P.closeMentalPicker();

        P.renderAll();

        return true;
    };
    /* ==========================================
       顯示心理干擾卡選擇介面

       主持人實際抽取心理干擾卡，
       再選擇相同編號。
    ========================================== */

    P.renderMentalPicker = function (player) {
        const container = P.$("mentalCardPicker");

        if (!container) {
            console.error(
                "找不到 mentalCardPicker 容器。"
            );

            return;
        }

        container.innerHTML = "";
        container.hidden = false;

        const wrapper = P.makeElement(
            "div",
            "card-picker"
        );

        const title = P.makeElement(
            "h3",
            "",
            "心理干擾｜抽取卡牌"
        );

        const description = P.makeElement(
            "p",
            "",
            `${player.name} 的精神值已降至 ${player.sanity} 點，請從實體心理干擾牌堆抽取一張卡牌，再登記卡牌編號。`
        );

        const select = P.makeElement("select");

        select.className = "setup-field-select";

        P.SELECTOR.renderSelect(
            select,
            "心理干擾卡"
        );

        // 已經在本回合使用的心理干擾卡不可重複抽取
        Array.from(select.options).forEach(option => {
            if (
                P.gameData.usedMentalCards.includes(
                    option.value
                )
            ) {
                option.remove();
            }
        });

        const detail = P.makeElement(
            "div",
            "selected-card-detail"
        );

        const confirmButton = P.makeElement(
            "button",
            "primary-btn",
            "確認心理干擾卡"
        );

        confirmButton.type = "button";
        confirmButton.disabled = true;


        /* ---------- 選擇心理干擾卡 ---------- */

        select.addEventListener("change", () => {
            const card = P.getMentalCard(
                select.value
            );

            detail.innerHTML = "";

            confirmButton.disabled = !card;

            if (card) {
                P.SELECTOR.renderCardDetail(
                    card,
                    detail
                );
            }
        });


        /* ---------- 確認心理干擾卡 ---------- */

        confirmButton.addEventListener("click", () => {
            const card = P.getMentalCard(
                select.value
            );

            if (!card) {
                P.showInlineMessage(
                    "請先選擇心理干擾卡。"
                );

                return;
            }

            if (
                P.gameData.usedMentalCards.includes(
                    card.id
                )
            ) {
                P.showInlineMessage(
                    "這張心理干擾卡本回合已經使用過。"
                );

                return;
            }

            P.confirmMentalCard(
                player.id,
                card
            );
        });


        wrapper.append(
            title,
            description,
            select,
            detail,
            confirmButton
        );

        container.appendChild(wrapper);
    };


    /* ==========================================
       確認心理干擾卡
    ========================================== */

    P.confirmMentalCard = function (playerId, card) {
        if (!P.gameData || !card) return;

        if (P.rejectEndedGameAction()) return;

        const player = P.STATE.getPlayer(playerId);

        if (!player) {
            P.showInlineMessage(
                "找不到玩家資料。"
            );

            return;
        }

        const eventSession = P.EFFECTS.getEventResolution();
        const eventMentalQueue = Boolean(
            eventSession?.status === "waiting" &&
            eventSession.queueKind === "mental-card" &&
            Number(eventSession.pendingPlayerIds[eventSession.currentPlayerIndex]) === Number(playerId)
        );

        if (
            P.gameData.usedMentalCards.includes(
                card.id
            )
        ) {
            P.showInlineMessage(
                "這張心理干擾卡本回合已經使用過。"
            );

            return;
        }

        if (
            !eventMentalQueue &&
            player.mentalDrawnRound !==
            P.gameData.currentRound
        ) {
            P.showInlineMessage(
                "這名玩家本回合沒有觸發心理干擾。"
            );

            return;
        }


        /* ---------- 備份遊戲狀態 ---------- */

        const stateBeforeMental = JSON.parse(
            JSON.stringify(P.STATE.get())
        );

        if (!P.HISTORY.snapshot()) {
            P.showInlineMessage(
                "無法建立心理干擾前的遊戲紀錄。"
            );

            return;
        }


        /* ---------- 記錄已使用心理干擾卡 ---------- */

        P.gameData.usedMentalCards.push(
            card.id
        );


        /* ---------- 記錄玩家心理干擾效果 ---------- */

        const currentPlayer = P.STATE.getPlayer(
            playerId
        );

        currentPlayer.mentalEffects.push({
            cardId: card.id,
            name: card.name,
            effect: card.effect,
            round: P.gameData.currentRound,
            duration: card.effect.duration
        });


        /* ---------- 記錄玩家行動 ---------- */

        currentPlayer.actions.push({
            round: P.gameData.currentRound,
            action: "心理干擾",
            cardId: card.id,
            cardName: card.name
        });


        /* ==========================================
           執行立即效果
        ========================================== */

        if (
            card.effect.type ===
            "reveal-clue-and-lose-sanity"
        ) {
            P.gameData.pendingMentalCardId = card.id;
            P.gameData.pendingMentalPlayerId = playerId;
            P.gameData.pendingMentalReason = eventMentalQueue
                ? `事件 ${eventSession.eventId} 心理干擾`
                : P.gameData.pendingMentalReason;
            // 先同步並儲存已選擇的心理干擾卡
            P.gameData = P.STATE.get();

            if (!P.save()) {
                P.STATE.set(stateBeforeMental);
                P.gameData = P.STATE.get();

                P.showInlineMessage(
                    "心理干擾卡儲存失敗，已還原原本的遊戲狀態。"
                );

                return;
            }

            // 儲存成功後，再讓主持人選擇要公開的線索
            P.renderMentalCluePicker(
                currentPlayer,
                card
            );

            return;
        }


        /* ==========================================
           儲存心理干擾結果
        ========================================== */

        if (eventMentalQueue) {
            const completed = P.EFFECTS.completeEventPlayer(playerId, {
                deferSave: true,
                eventComplete: true
            });
            if (!completed.success) {
                P.STATE.set(stateBeforeMental);
                P.gameData = P.STATE.get();
                P.showInlineMessage(completed.message);
                return;
            }
        } else {
            P.gameData.pendingMentalPlayerId = null;
            P.gameData.pendingMentalReason = null;
        }

        P.gameData = P.STATE.get();

        P.queueLog(`${currentPlayer.name} 抽取心理干擾卡：${card.id}｜${card.name}。`);
        P.queueLog(`心理干擾效果：${card.description}`);

        if (!P.save()) {
            P.STATE.set(stateBeforeMental);

            P.gameData = P.STATE.get();

            P.showInlineMessage(
                "心理干擾卡儲存失敗，已還原原本的遊戲狀態。"
            );

            return;
        }


        /* ---------- 記錄遊戲紀錄 ---------- */


        /* ---------- 顯示效果 ---------- */

        P.showInlineMessage(
            `${card.name}\n\n${card.description}`
        );


        /* ---------- 關閉選擇介面 ---------- */

        P.closeMentalPicker();

        P.renderAll();

        // 事件卡與新回合使用同一張卡效果，只分開推進各自的玩家隊列。
        if (eventMentalQueue) {
            const updatedSession = P.EFFECTS.getEventResolution();
            if (updatedSession.status === "waiting") {
                P.renderMentalPicker(
                    P.STATE.getPlayer(
                        updatedSession.pendingPlayerIds[updatedSession.currentPlayerIndex]
                    )
                );
            } else {
                P.renderEventResolution?.();
            }
        } else {
            P.advanceMentalDrawQueue();
        }
    };


    /* ==========================================
       MIND-06｜選擇要公開的線索卡
    ========================================== */

    P.renderMentalCluePicker = function (
        player,
        mentalCard
    ) {
        const container = P.$("mentalCardPicker");

        if (!container) return;

        container.innerHTML = "";

        const wrapper = P.makeElement(
            "div",
            "card-picker"
        );

        const title = P.makeElement(
            "h3",
            "",
            "最後的清醒｜公開線索"
        );

        const description = P.makeElement(
            "p",
            "",
            "請選擇一張自己持有的線索卡，立即公開給所有玩家。公開後精神值減少 1 點。"
        );

        const select = P.makeElement("select");

        select.className = "setup-field-select";

        const placeholder = P.makeElement(
            "option",
            "",
            "請選擇要公開的線索卡"
        );

        placeholder.value = "";

        select.appendChild(placeholder);


        // 只顯示目前玩家持有的線索卡
        player.clues.forEach(clueId => {
            const clue = P.DATA.find(clueId);

            if (!clue) return;

            const option = P.makeElement(
                "option",
                "",
                `${clue.id}｜${clue.name}`
            );

            option.value = clue.id;

            select.appendChild(option);
        });


        const detail = P.makeElement(
            "div",
            "selected-card-detail"
        );

        const confirmButton = P.makeElement(
            "button",
            "primary-btn",
            "公開線索並扣除精神值"
        );

        confirmButton.type = "button";
        confirmButton.disabled = true;


        /* ---------- 顯示線索卡 ---------- */

        select.addEventListener("change", () => {
            const clue = P.DATA.find(
                select.value
            );

            detail.innerHTML = "";

            confirmButton.disabled = !clue;

            if (clue) {
                P.SELECTOR.renderCardDetail(
                    clue,
                    detail
                );
            }
        });


        /* ==========================================
           確認公開線索
        ========================================== */

        confirmButton.addEventListener("click", () => {
            if (P.rejectEndedGameAction()) return;

            const clue = P.DATA.find(
                select.value
            );

            const currentPlayer = P.STATE.getPlayer(
                player.id
            );

            if (!clue || !currentPlayer) {
                P.showInlineMessage(
                    "請選擇有效的線索卡。"
                );

                return;
            }

            if (
                !currentPlayer.clues.includes(
                    clue.id
                )
            ) {
                P.showInlineMessage(
                    "這張線索卡不屬於目前玩家。"
                );

                return;
            }
            // 避免同一張線索重複公開
            if (
                P.gameData.publicClues?.some(item =>
                    item.cardId === clue.id &&
                    item.playerId === player.id
                )
            ) {
                P.showInlineMessage(
                    "這張線索已經公開過，請選擇其他線索。"
                );

                return;
            }

            const stateBeforeReveal = JSON.parse(
                JSON.stringify(P.STATE.get())
            );

            const eventSession = P.EFFECTS.getEventResolution();
            const eventMentalQueue = Boolean(
                eventSession?.status === "waiting" &&
                eventSession.queueKind === "mental-card" &&
                Number(eventSession.pendingPlayerIds[eventSession.currentPlayerIndex]) === Number(player.id)
            );


            /* ---------- 公開線索 ---------- */

            if (!Array.isArray(P.gameData.publicClues)) {
                P.gameData.publicClues = [];
            }

            if (
                !P.gameData.publicClues.some(item =>
                    item.cardId === clue.id &&
                    item.playerId === player.id
                )
            ) {
                P.gameData.publicClues.push({
                    cardId: clue.id,
                    playerId: player.id,
                    playerName: currentPlayer.name,
                    round: P.gameData.currentRound
                });
            }


            /* ---------- 扣除 1 點精神值 ---------- */

            // 直接扣除，不呼叫一般精神值損失函式，
            // 避免 MIND-06 再次觸發心理干擾。
            currentPlayer.sanity = Math.max(
                0,
                currentPlayer.sanity - 1
            );


            /* ---------- 記錄立即效果 ---------- */

            currentPlayer.actions.push({
                round: P.gameData.currentRound,
                action: "心理干擾效果",
                cardId: mentalCard.id,
                revealedClue: clue.id,
                sanityLoss: 1
            });


            /* ---------- 清除待處理心理干擾 ---------- */

            let eventQueueResult = null;
            if (eventMentalQueue) {
                eventQueueResult = P.EFFECTS.completeEventPlayer(player.id, {
                    deferSave: true,
                    eventComplete: true
                });
                if (!eventQueueResult.success) {
                    P.STATE.set(stateBeforeReveal);
                    P.gameData = P.STATE.get();
                    P.showInlineMessage(eventQueueResult.message);
                    return;
                }
            } else {
                P.gameData.pendingMentalPlayerId = null;
                P.gameData.pendingMentalReason = null;
                P.gameData.pendingMentalCardId = null;
            }

            P.gameData = P.STATE.get();

            P.queueLog(`${currentPlayer.name} 因 MIND-06 公開線索卡：${clue.id}｜${clue.name}。`);
            P.queueLog(`${currentPlayer.name} 因最後的清醒，精神值減少 1 點，目前為 ${currentPlayer.sanity}。`);


            /* ---------- 儲存 ---------- */

            if (!P.save()) {
                P.STATE.set(stateBeforeReveal);

                P.gameData = P.STATE.get();

                P.showInlineMessage(
                    "公開線索失敗，已還原原本的遊戲狀態。"
                );

                return;
            }


            /* ---------- 記錄遊戲紀錄 ---------- */


            /* ---------- 關閉介面 ---------- */

            P.closeMentalPicker();

            P.renderAll();

            P.showInlineMessage(
                `已公開線索：${clue.name}\n\n精神值減少 1 點，目前為 ${currentPlayer.sanity}。`
            );

            // 事件隊列與新回合隊列共用卡牌效果，但各自推進玩家。
            if (eventMentalQueue) {
                const updatedSession = P.EFFECTS.getEventResolution();
                if (updatedSession.status === "waiting") {
                    P.renderMentalPicker(
                        P.STATE.getPlayer(
                            updatedSession.pendingPlayerIds[updatedSession.currentPlayerIndex]
                        )
                    );
                } else {
                    P.renderEventResolution?.();
                }
            } else {
                P.advanceMentalDrawQueue();
            }
        });


        wrapper.append(
            title,
            description,
            select,
            detail,
            confirmButton
        );

        container.appendChild(wrapper);
    };


    /* ==========================================
       關閉心理干擾介面
    ========================================== */

    P.closeMentalPicker = function () {
        const container = P.$("mentalCardPicker");

        if (container) {
            container.innerHTML = "";
            container.hidden = true;
        }
    };


    /* ==========================================
       檢查玩家心理干擾效果
    ========================================== */

    P.getMentalEffects = function (player) {
        if (!player || !Array.isArray(player.mentalEffects)) {
            return [];
        }

        return player.mentalEffects.filter(effect =>
            effect.duration === "current-round" &&
            effect.round === P.gameData.currentRound
        );
    };


    /* ==========================================
       判斷玩家是否受到指定心理干擾
    ========================================== */

    P.hasMentalEffect = function (
        player,
        effectType
    ) {
        return P.getMentalEffects(player).some(
            effect => effect.effect?.type === effectType
        );
    };


    /* ==========================================
       判斷玩家是否能執行行動
    ========================================== */

    P.canPerformMentalRestrictedAction = function (
        player,
        action
    ) {
        if (!player) return false;

        const effects = P.getMentalEffects(player);

        for (const mentalEffect of effects) {
            const effect = mentalEffect.effect;

            if (
                effect.type === "restrict-actions" &&
                Array.isArray(effect.blockedActions) &&
                effect.blockedActions.includes(action)
            ) {
                return false;
            }
        }

        return true;
    };


    /* ==========================================
       取得心理干擾提示
    ========================================== */

    P.getMentalEffectMessages = function (player) {
        return P.getMentalEffects(player).map(effect => {
            const card = P.getMentalCard(effect.cardId);

            return card
                ? `${card.name}：${card.description}`
                : "";
        }).filter(Boolean);
    };

    /* ==========================================
    結算階段：結束本回合心理干擾效果

    1. 清除本回合 MIND-01～05 效果
    2. 不重置本回合抽卡紀錄
    3. 不提前歸還已使用的心理干擾卡
    4. MIND-06 為立即效果，不受影響
    ========================================== */

    P.clearMentalEffectsAtSettlement = function () {
        if (!P.gameData || !Array.isArray(P.gameData.players)) {
            return false;
        }

        const currentRound = P.gameData.currentRound;

        P.gameData.players.forEach(player => {
            if (!Array.isArray(player.mentalEffects)) {
                player.mentalEffects = [];
                return;
            }

            player.mentalEffects = player.mentalEffects.filter(
                effect => !(
                    effect.duration === "current-round" &&
                    effect.round === currentRound
                )
            );
        });

        return true;
    };
    /* ==========================================
       新回合開始前重置心理干擾

       1. 清除上一回合限時效果
       2. 心理干擾卡歸還牌堆
       3. 清除上一回合抽卡紀錄
       4. 清除舊的抽卡隊列
    ========================================== */

    P.resetMentalEffectsForNewRound = function () {
        if (!P.gameData) return false;

        P.initMentalData();

        P.gameData.players.forEach(player => {
            player.mentalEffects =
                player.mentalEffects.filter(effect =>
                    effect.duration !== "current-round"
                );

            player.mentalDrawnRound = null;
        });

        P.gameData.usedMentalCards = [];

        P.gameData.pendingMentalPlayerId = null;
        P.gameData.pendingMentalReason = null;
        P.gameData.pendingMentalCardId = null;

        P.gameData.mentalDrawQueue = [];
        P.gameData.mentalDrawQueueIndex = 0;

        P.closeMentalPicker();

        return P.save();
    };


    /* ==========================================
       初始化心理干擾系統
    ========================================== */

    P.initMental = function () {
        P.initMentalData();

        const container = P.$("mentalCardPicker");

        if (container) {
            container.innerHTML = "";
            container.hidden = true;
        }
    };


})();

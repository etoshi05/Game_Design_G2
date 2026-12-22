/* ==========================================
   NIGHT ROAD｜回合與階段管理
   檔案：play-round.js

   負責：
   1. 建立動態卡牌容器
   2. 管理遊戲階段
   3. 管理回合切換
   4. 管理心理干擾卡歸還
   5. 檢查遊戲結局條件
   6. 撤銷上一個操作
   7. 恢復遊戲進度
========================================== */

(() => {
    "use strict";

    const P = window.NIGHTROAD_PLAY;

    P.resolveEvent12AtRoundEnd = function () {
        const session = P.gameData?.eventResolution;
        if (
            P.getCurrentEventId?.() !== "EVENT-12" ||
            session?.eventId !== "EVENT-12" ||
            session.status === "completed"
        ) {
            return { success: true, handled: false };
        }

        return P.EFFECTS.dispatchEvent("roundEnd", {
            skipSnapshot: true,
            deferSave: true
        });
    };


    /* ==========================================
       確保動態卡牌容器存在
    ========================================== */

    P.ensureDynamicContainers = function () {
        const el = P.el;

        if (!P.$("eventCardPicker")) {
            const eventPicker = P.makeElement("div");
            eventPicker.id = "eventCardPicker";

            el.eventDescription.insertAdjacentElement(
                "afterend",
                eventPicker
            );
        }

        if (!P.$("eventCardResult")) {
            const eventResult = P.makeElement("div");
            eventResult.id = "eventCardResult";

            P.$("eventCardPicker").insertAdjacentElement(
                "afterend",
                eventResult
            );
        }

        if (!P.$("exploreCardPicker")) {
            const explorePicker = P.makeElement("div");
            explorePicker.id = "exploreCardPicker";

            el.actionResult.insertAdjacentElement(
                "afterend",
                explorePicker
            );
        }

        if (!P.$("exploreCardResult")) {
            const exploreResult = P.makeElement("div");
            exploreResult.id = "exploreCardResult";

            P.$("exploreCardPicker").insertAdjacentElement(
                "afterend",
                exploreResult
            );
        }

        if (!P.$("verifyCardPicker")) {
            const verifyPicker = P.makeElement("div");
            verifyPicker.id = "verifyCardPicker";

            P.$("exploreCardResult").insertAdjacentElement(
                "afterend",
                verifyPicker
            );
        }
        // 心理干擾卡選擇容器
        if (!P.$("mentalCardPicker")) {
            const mentalPicker = P.makeElement("div");

            mentalPicker.id = "mentalCardPicker";
            mentalPicker.hidden = true;

            P.$("verifyCardPicker").insertAdjacentElement(
                "afterend",
                mentalPicker
            );
        }
    };


    /* ==========================================
       清除上一回合心理干擾
    ========================================== */

    P.resetMentalEffects = function () {
        if (!P.gameData) {
            return false;
        }

        if (typeof P.resetMentalEffectsForNewRound !== "function") {
            console.error("心理干擾重置模組尚未載入。");
            return false;
        }

        const result = P.resetMentalEffectsForNewRound();

        return result !== false;
    };


    /* ==========================================
       階段切換
    ========================================== */
    P.changePhase = function (direction) {
        if (!P.gameData) {
            return;
        }

        if (P.rejectEndedGameAction()) return;

        if (P.pendingAction) {
            P.showInlineMessage(
                "請先完成目前玩家的卡牌選擇及確認。"
            );
            return;
        }
        // 心理干擾尚未完成時，不可切換階段
        if (P.gameData.pendingMentalPlayerId) {
            P.showInlineMessage(
                "請先完成目前玩家的心理干擾抽卡及效果處理，才能切換階段。"
            );
            return;
        }

        if (P.gameData.eventResolution?.status === "waiting") {
            P.showInlineMessage("請先完成目前事件卡的待處理選擇。");
            return;
        }


        const currentIndex = P.PHASES.findIndex(
            item => item.id === P.gameData.currentPhase
        );

        if (currentIndex < 0) {
            P.showInlineMessage(
                "目前遊戲階段資料異常，無法切換階段。"
            );
            return;
        }

        const nextIndex = currentIndex + direction;

        if (
            nextIndex < 0 ||
            nextIndex >= P.PHASES.length
        ) {
            return;
        }

        // 事件階段必須先確認事件卡
        if (
            direction > 0 &&
            P.gameData.currentPhase === "event"
        ) {
            if (!P.gameData.currentEvent) {
                P.showInlineMessage(
                    "請先選擇本回合實際抽到的事件卡。"
                );
                return;
            }
        }

        // 行動階段必須完成所有玩家行動
        if (
            direction > 0 &&
            P.gameData.currentPhase === "action"
        ) {
            const unfinished = P.gameData.players.filter(
                player => !P.playerHasActed(player)
            );

            if (unfinished.length > 0) {
                P.showInlineMessage(
                    `${unfinished.map(player => player.name).join("、")} 還未完成行動。`
                );
                return;
            }
        }

        const stateBefore = JSON.parse(
            JSON.stringify(P.gameData)
        );

        // 保存操作前狀態
        if (!P.HISTORY.snapshot()) {
            P.showInlineMessage(
                "無法保存目前紀錄，請稍後再試。"
            );
            return;
        }

        // 記錄即將進入的階段
        const nextPhase = P.PHASES[nextIndex].id;

        // 更新目前階段
        P.gameData.currentPhase = nextPhase;

        // 如果進入結算階段，立即結束本回合心理干擾效果
        if (nextPhase === "settlement") {
            if (
                typeof P.clearMentalEffectsAtSettlement === "function"
            ) {
                const cleared = P.clearMentalEffectsAtSettlement();

                if (!cleared) {
                    P.STATE.set(stateBefore);
                    P.gameData = P.STATE.get();

                    P.showInlineMessage(
                        "心理干擾效果結算失敗，已還原操作前狀態。"
                    );

                    return;
                }
            }
        }

        // 儲存階段及心理干擾狀態
        if (!P.save()) {
            P.STATE.set(stateBefore);
            P.gameData = P.STATE.get();

            P.showInlineMessage(
                "遊戲資料儲存失敗，已還原操作前狀態。"
            );
            return;
        }

        P.renderAll();
    };


    /* ==========================================
       下一回合

       新回合流程：
       1. 確認上一回合已結算
       2. 進入下一回合
       3. 清除上一回合心理干擾
       4. 檢查所有玩家精神值
       5. 符合條件者依序抽卡
       6. 全部完成後進入事件階段
    ========================================== */

    P.nextRound = function () {
        if (!P.gameData) {
            return;
        }

        if (P.gameData.gameStatus !== "ongoing") {
            P.showInlineMessage("本局已結束，不能再推進回合。");
            return;
        }

        // 心理干擾尚未完成時不可進入下一回合
        if (P.gameData.pendingMentalPlayerId) {
            P.showInlineMessage(
                "請先完成目前玩家的心理干擾抽卡及效果處理。"
            );
            return;
        }

        if (P.gameData.eventResolution?.status === "waiting") {
            P.showInlineMessage("請先完成目前事件卡的待處理選擇。");
            return;
        }

        if (P.pendingAction) {
            P.showInlineMessage(
                "請先完成目前玩家的卡牌選擇及確認。"
            );
            return;
        }

        // 必須先完成本回合結算
        if (P.gameData.currentPhase !== "settlement") {
            P.showInlineMessage(
                "請先完成本回合的事件、討論、玩家行動及結算。"
            );
            return;
        }

        // 確認所有玩家都已完成行動
        const unfinishedPlayers =
            P.gameData.players.filter(
                player => !P.playerHasActed(player)
            );

        if (unfinishedPlayers.length > 0) {
            P.el.hostHintText.textContent =
                `${unfinishedPlayers.map(player => player.name).join("、")} 還未完成行動，無法進入下一回合。`;

            P.el.hostHintText.style.color = "#e05252";

            return;
        }

        // 確認本回合事件卡已經選定
        if (!P.gameData.currentEvent) {
            P.el.hostHintText.textContent =
                "本回合尚未確認事件卡，無法進入下一回合。";

            P.el.hostHintText.style.color = "#e05252";

            return;
        }

        // 第六回合完成結算後，檢查結局
        if (P.gameData.currentRound >= 6) {
            P.showEndingCheck();
            return;
        }

        const stateBefore = JSON.parse(
            JSON.stringify(P.gameData)
        );

        // 保存操作前狀態
        if (!P.HISTORY.snapshot()) {
            P.showInlineMessage(
                "無法保存目前紀錄，請稍後再試。"
            );
            return;
        }

        // 先記錄上一回合結束時，每位玩家的最後位置
        const event12Result = P.resolveEvent12AtRoundEnd();
        if (!event12Result.success) {
            P.STATE.set(stateBefore);
            P.gameData = P.STATE.get();
            P.renderAll();
            P.showInlineMessage(event12Result.message || "EVENT-12 結算失敗，狀態已還原。", "error");
            return;
        }
        if (event12Result.handled && !P.queueLog(event12Result.message)) {
            P.STATE.set(stateBefore);
            P.gameData = P.STATE.get();
            P.renderAll();
            P.showInlineMessage("EVENT-12 結算紀錄無法保存，狀態已還原。", "error");
            return;
        }

        P.gameData.players.forEach(player => {
            player.previousRoundLocation = player.location || null;
            player.previousRoundLocationRound = P.gameData.currentRound;
        });

        // 進入下一回合，但先保留結算階段
        P.gameData.currentRound++;
        P.gameData.currentPhase = "settlement";
        P.gameData.currentPlayerIndex = 0;
        P.gameData.currentEvent = null;

        // 清除上一回合心理干擾效果及歸還卡牌
        if (!P.resetMentalEffects()) {
            P.STATE.set(stateBefore);
            P.gameData = P.STATE.get();

            P.showInlineMessage(
                "心理干擾狀態重置失敗，已還原遊戲資料。"
            );
            return;
        }

        // 清除上一回合的事件卡顯示
        const eventResult = P.$("eventCardResult");

        if (eventResult) {
            eventResult.innerHTML = "";
            eventResult.hidden = true;
        }

        const eventPicker = P.$("eventCardPicker");

        if (eventPicker) {
            eventPicker.innerHTML = "";
        }

        P.queueLog(`進入第 ${P.gameData.currentRound} 回合，上一回合心理干擾卡已歸還牌庫。`);

        // 儲存新回合初始狀態
        if (!P.save()) {
            P.STATE.set(stateBefore);
            P.gameData = P.STATE.get();
            P.renderAll();

            P.showInlineMessage(
                "遊戲資料儲存失敗，已還原操作前狀態。"
            );
            return;
        }

        P.renderAll();

        // 檢查新回合所有玩家的精神值
        if (
            typeof P.startNewRoundMentalChecks !== "function"
        ) {
            P.showInlineMessage(
                "心理干擾檢查模組尚未載入。"
            );
            return;
        }

        if (!P.startNewRoundMentalChecks()) {
            P.showInlineMessage(
                "新回合心理干擾檢查失敗，請確認遊戲資料。"
            );
            return;
        }
    };


    /* ==========================================
       上一回合
    ========================================== */

    P.previousRound = function () {
        if (!P.gameData) {
            return;
        }

        if (P.rejectEndedGameAction()) return;
        // 心理干擾尚未完成時，不可返回上一回合
        if (P.gameData.pendingMentalPlayerId) {
            P.showInlineMessage(
                "請先完成目前玩家的心理干擾抽卡及效果處理，才能返回上一回合。"
            );
            return;
        }
        if (P.pendingAction) {
            P.showInlineMessage(
                "請先完成或取消目前待處理的行動，才能返回上一回合。"
            );
            return;
        }

        if (P.gameData.currentRound <= 1) {
            P.showInlineMessage(
                "目前已經是第一回合。"
            );
            return;
        }

        const stateBefore = JSON.parse(
            JSON.stringify(P.gameData)
        );

        // 保存操作前狀態
        if (!P.HISTORY.snapshot()) {
            P.showInlineMessage(
                "無法保存目前紀錄，請稍後再試。"
            );
            return;
        }

        P.gameData.currentRound--;
        P.gameData.currentPhase = "event";
        P.gameData.currentPlayerIndex = 0;
        P.gameData.currentEvent = null;

        // 清除事件卡畫面
        const eventResult = P.$("eventCardResult");

        if (eventResult) {
            eventResult.innerHTML = "";
            eventResult.hidden = true;
        }

        const eventPicker = P.$("eventCardPicker");

        if (eventPicker) {
            eventPicker.innerHTML = "";
        }

        P.queueLog(`返回第 ${P.gameData.currentRound} 回合。`);

        if (!P.save()) {
            P.STATE.set(stateBefore);
            P.gameData = P.STATE.get();
            P.renderAll();

            P.showInlineMessage(
                "遊戲資料儲存失敗，已還原操作前狀態。"
            );
            return;
        }

        P.renderAll();

    };


    /* ==========================================
       結局條件檢查
    ========================================== */

    P.showEndingCheck = function () {
        if (!P.gameData) {
            return;
        }

        const stateBefore = JSON.parse(JSON.stringify(P.gameData));

        const result = P.EFFECTS.resolveGameEnding("deadline");

        if (!result || !result.success) {
            P.showInlineMessage(
                result?.message || "無法判定本局結局。"
            );
            return;
        }

        P.gameData = P.STATE.get();
        const event12Result = P.resolveEvent12AtRoundEnd();
        if (!event12Result.success) {
            P.STATE.set(stateBefore);
            P.gameData = P.STATE.get();
            P.renderAll();
            P.showInlineMessage(event12Result.message || "EVENT-12 結算失敗，狀態已還原。", "error");
            return;
        }
        if (!result.alreadyEnded) {
            if (!P.queueLog(result.message)) {
                if (event12Result.handled) {
                    P.STATE.set(stateBefore);
                }
                P.gameData = P.STATE.get();
                P.renderAll();
                P.showInlineMessage("結局紀錄無法建立，遊戲狀態未變更。", "error");
                return;
            }
        }
        if (event12Result.handled && !P.queueLog(event12Result.message)) {
            P.STATE.set(stateBefore);
            P.gameData = P.STATE.get();
            P.renderAll();
            P.showInlineMessage("EVENT-12 結算紀錄無法保存，狀態已還原。", "error");
            return;
        }

        if (!P.save()) {
            if (event12Result.handled) {
                P.STATE.set(stateBefore);
            }
            P.gameData = P.STATE.get();
            P.renderAll();
            P.showInlineMessage("結局存檔失敗，已還原操作前狀態。", "error");
            return;
        }

        P.renderAll();

        const endingMessages = {
            escape: "全隊已完成正式逃離。結局：成功逃離。",
            truth: "全隊已完成正式逃離並取得真相線索。結局：揭開真相。",
            failed: "第六回合結束時並非全體玩家都已完成正式逃離。結局：未能逃離。"
        };

        P.showInlineMessage(
            endingMessages[result.endingType] || result.message,
            result.gameStatus === "won" ? "success" : "error"
        );
    };


    /* ==========================================
       撤銷上一個操作
    ========================================== */

    P.undoLastAction = function () {
        if (P.rejectEndedGameAction()) return;

        // 心理干擾尚未完成時，不可撤銷操作
        if (P.gameData?.pendingMentalPlayerId) {
            P.showInlineMessage(
                "請先完成目前玩家的心理干擾抽卡及效果處理，才能撤銷操作。"
            );
            return;
        }
        if (P.pendingAction) {
            P.showInlineMessage(
                "目前有尚未完成的行動，請先完成或取消，再執行撤銷。"
            );
            return;
        }

        const result = P.HISTORY.undo();

        if (!result || !result.success) {
            P.showInlineMessage(
                result?.message || "復原操作失敗。"
            );
            return;
        }

        P.gameData = P.STATE.get();
        P.pendingAction = null;
        P.currentExplorationLocation = null;

        P.renderAll();

    };


    /* ==========================================
       恢復遊戲
    ========================================== */

    P.restoreGame = function () {
        if (!P.STATE || typeof P.STATE.load !== "function") {
            console.error("遊戲狀態模組尚未載入。");
            return;
        }

        P.gameData = P.STATE.load();

        if (!P.gameData) {
            const el = P.el;

            P.setVisible(el.setupPanel, true);
            P.setVisible(el.rulesPanel, false);
            P.setVisible(el.playersPanel, false);
            P.setVisible(el.roundPanel, false);
            P.setVisible(el.logPanel, false);
            P.setVisible(el.bottomControls, false);

            P.renderPlayerSetup();

            return;
        }

        P.pendingAction = null;
        P.currentExplorationLocation = null;

        P.showGamePanels();
        P.ensureDynamicContainers();
        P.renderAll();

        // 恢復尚未完成的心理干擾流程
        const pendingPlayerId =
            P.gameData.pendingMentalPlayerId;

        if (pendingPlayerId && !P.isGameEnded()) {
            const player = P.STATE.getPlayer(pendingPlayerId);

            if (player) {
                const pendingCardId =
                    P.gameData.pendingMentalCardId;

                // 已選 MIND-06，恢復線索選擇介面
                if (pendingCardId) {
                    const card = P.getMentalCard(pendingCardId);

                    if (card) {
                        P.renderMentalCluePicker(player, card);
                    } else {
                        console.error("找不到待處理的心理干擾卡。");
                    }
                }

                // 尚未選卡，恢復心理干擾抽卡介面
                else {
                    P.renderMentalPicker(player);
                }
            }
        }

        if (
            typeof P.restoreEventResolution === "function" &&
            !P.isGameEnded()
        ) {
            P.restoreEventResolution();
        }
    };


    /* ==========================================
       綁定階段及回合按鈕
    ========================================== */

    P.initRound = function () {
        const el = P.el;

        el.previousPhase.addEventListener(
            "click",
            () => P.changePhase(-1)
        );

        el.nextPhase.addEventListener("click", () => {
            if (P.gameData?.currentPhase === "settlement") {
                P.nextRound();
                return;
            }

            P.changePhase(1);
        });

        el.previousRound.addEventListener(
            "click",
            P.previousRound
        );

        el.undoLastAction.addEventListener("click", () => {
            if (el.undoLastAction.disabled) return;

            if (!window.confirm(
                "確定要復原上一個操作？復原後將恢復該操作前的遊戲狀態。"
            )) return;

            P.undoLastAction();
        });
    };

})();

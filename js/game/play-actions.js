/* ==========================================
   NIGHT ROAD｜玩家行動流程
   檔案：play-actions.js

   負責：
   1. 取得目前玩家
   2. 判斷玩家是否已行動
   3. 管理特殊事件選項
   4. 處理一般玩家行動
   5. 管理待完成行動
   6. 完成玩家行動
   7. 處理正式逃離
========================================== */

(() => {
    "use strict";

    const P = window.NIGHTROAD_PLAY;

    if (!P) {
        console.error("玩家行動系統載入失敗。");
        return;
    }


    /* ==========================================
       取得目前玩家
    ========================================== */

    P.getActivePlayer = function () {
        if (
            !P.gameData ||
            !Array.isArray(P.gameData.players) ||
            !P.el?.activePlayer
        ) {
            return null;
        }

        const index = Number(P.el.activePlayer.value);

        if (!Number.isInteger(index)) {
            return null;
        }

        return P.gameData.players[index] || null;
    };


    /* ==========================================
        判斷玩家是否已完成本回合行動

        心理干擾抽卡、心理干擾效果、
        使用道具、事件結算及角色能力
        都不算玩家正式行動。
    ========================================== */

    P.playerHasActed = function (player) {
        if (!player) {
            return false;
        }

        // 已正式逃離的玩家不再參與後續回合行動。
        if (player.escaped === true) return true;

        if (!Array.isArray(player.actions)) return false;

        const nonTurnActions = [
            "使用道具",
            "事件結算",
            "使用特殊能力",
            "角色能力",
            "心理干擾",
            "心理干擾效果"
        ];

        return player.actions.some(action =>
            action.round === P.gameData.currentRound &&
            !nonTurnActions.includes(action.action)
        );
    };


    /* ==========================================
       取得目前事件 ID
    ========================================== */

    P.getCurrentEventId = function () {
        const event = P.gameData?.currentEvent;

        return typeof event === "string"
            ? event
            : event?.id || null;
    };
    /* ==========================================
    心理干擾｜行動限制檢查
    ========================================== */

    P.checkMentalActionPermission = function (player, action) {
        if (!player) {
            return false;
        }

        // 沒有心理干擾判斷模組時，不阻擋一般行動
        if (
            typeof P.canPerformMentalRestrictedAction !== "function"
        ) {
            return true;
        }

        const allowed = P.canPerformMentalRestrictedAction(
            player,
            action
        );

        if (!allowed) {
            P.showInlineMessage(
                `${player.name} 受到「時間停滯」影響，目前無法執行此行動。\n\n本回合仍可移動、休息及驗證規則。`
            );

            return false;
        }

        return true;
    };

    /* ==========================================
       EVENT-01：特殊事件選項
    ========================================== */

    P.renderEventActionOptions = function (player) {
        const container = P.$("eventActionOptions");

        if (!container) {
            return;
        }

        container.innerHTML = "";
        container.hidden = true;

        if (
            !player ||
            player.escaped ||
            P.isGameEnded() ||
            P.gameData?.currentPhase !== "action" ||
            P.getCurrentEventId() !== "EVENT-01" ||
            P.gameData?.eventResolution?.eventId === "EVENT-01" ||
            player.location !== "老屋" ||
            P.playerHasActed(player)
        ) {
            return;
        }

        container.hidden = false;

        const title = P.makeElement(
            "h3",
            "",
            "特殊事件｜三次敲門"
        );

        const description = P.makeElement(
            "p",
            "",
            "老屋外傳來三次敲門聲。開門調查會消耗本回合行動；不開門不會消耗行動。"
        );

        const buttons = P.makeElement(
            "div",
            "action-buttons"
        );

        const choices = [
            {
                action: "investigate",
                label: "調查／開門",
                icon: "⌕"
            },
            {
                action: "keepDoorClosed",
                label: "不開門",
                icon: "◇"
            }
        ];

        choices.forEach(choice => {
            const button = P.makeElement(
                "button",
                "game-action"
            );

            button.type = "button";

            const icon = P.makeElement(
                "span",
                "",
                choice.icon
            );

            button.append(
                icon,
                document.createTextNode(choice.label)
            );

            button.addEventListener("click", () => {
                P.handleEvent01Action(
                    player,
                    choice.action
                );
            });

            buttons.appendChild(button);
        });

        container.append(
            title,
            description,
            buttons
        );
    };


    /* ==========================================
       同行者｜互相扶持
    ========================================== */

    P.renderCompanionAbilityOptions = function (player) {
        const container = P.$("companionAbilityOptions");

        if (!container) return;

        container.innerHTML = "";
        container.hidden = true;

        if (
            !player ||
            player.escaped ||
            P.isGameEnded() ||
            player.role !== "同行者" ||
            P.gameData?.currentPhase !== "action" ||
            player.specialAbility?.used
        ) {
            return;
        }

        const currentPlayer = P.STATE.getPlayer(player.id);

        if (!currentPlayer) return;

        const title = P.makeElement(
            "h3",
            "",
            "同行者｜互相扶持"
        );

        const description = P.makeElement(
            "p",
            "",
            "每場遊戲限使用一次。選擇自己或同一地點的一名隊友，恢復 1 點精神值。"
        );

        const select = P.makeElement("select");

        select.className = "setup-field-select";

        const placeholder = P.makeElement(
            "option",
            "",
            "請選擇恢復精神值的玩家"
        );

        placeholder.value = "";

        select.appendChild(placeholder);

        const eligiblePlayers = P.gameData.players.filter(target => {
            const isSelf = target.id === currentPlayer.id;

            const sameLocation =
                currentPlayer.location &&
                target.location === currentPlayer.location;

            const canRecover =
                target.sanity < (target.maxSanity || 4);

            return (isSelf || sameLocation) && canRecover;
        });

        eligiblePlayers.forEach(target => {
            const option = P.makeElement(
                "option",
                "",
                `${target.name}｜精神值 ${target.sanity}/${target.maxSanity || 4}`
            );

            option.value = target.id;

            select.appendChild(option);
        });

        const button = P.makeElement(
            "button",
            "primary-btn",
            "使用互相扶持"
        );

        button.type = "button";
        button.disabled = true;

        select.addEventListener("change", () => {
            button.disabled = !select.value;
        });

        button.addEventListener("click", () => {
            if (P.rejectEndedGameAction()) return;

            const latestCompanion = P.STATE.getPlayer(currentPlayer.id);

            if (!latestCompanion || latestCompanion.escaped) {
                P.showInlineMessage("已逃離的玩家不能再使用角色能力。");
                return;
            }

            const targetPlayer = P.STATE.getPlayer(
                select.value
            );

            if (!targetPlayer) {
                P.showInlineMessage("請選擇有效的玩家。");
                return;
            }

            const result = P.EFFECTS.useCompanionAbility(
                currentPlayer.id,
                targetPlayer.id
            );

            if (!result || !result.success) {
                P.showInlineMessage(
                    result?.message || "同行者能力使用失敗。"
                );

                return;
            }

            P.gameData = P.STATE.get();

            P.renderAll();

            const updatedPlayer = P.STATE.getPlayer(
                currentPlayer.id
            );

            P.renderCompanionAbilityOptions(updatedPlayer);

            P.showInlineMessage(result.message);
        });

        container.hidden = false;

        container.append(
            title,
            description,
            select,
            button
        );
    };


    /* ==========================================
       EVENT-01：執行事件選項
    ========================================== */

    P.handleEvent01Action = function (player, choice) {
        if (!P.gameData || !player) {
            return;
        }

        if (P.rejectEndedGameAction() || player.escaped) {
            return;
        }

        // 防止重複觸發調查流程
        if (P.pendingAction) {
            P.showInlineMessage(
                "目前有尚未完成的行動，請先完成目前的卡牌選擇。"
            );

            return;
        }

        if (
            P.gameData.currentPhase !== "action" ||
            P.getCurrentEventId() !== "EVENT-01"
        ) {
            P.showInlineMessage(
                "目前無法執行三次敲門事件選項。"
            );

            return;
        }

        const currentPlayer = P.STATE.getPlayer(player.id);

        if (!currentPlayer) {
            P.showInlineMessage("找不到玩家資料。");
            return;
        }

        if (currentPlayer.escaped) {
            P.showInlineMessage("已逃離的玩家不能再執行事件行動。");
            return;
        }

        if (currentPlayer.location !== "老屋") {
            P.showInlineMessage(
                "只有位於老屋的玩家可以選擇此事件行動。"
            );

            return;
        }

        if (P.playerHasActed(currentPlayer)) {
            P.showInlineMessage(
                "這名玩家本回合已經完成行動。"
            );

            return;
        }


        /* ---------- 調查／開門 ---------- */

        if (choice === "investigate") {

            // MIND-04：禁止探索類行動
            if (
                !P.checkMentalActionPermission(
                    currentPlayer,
                    "explore"
                )
            ) {
                return;
            }


            P.pendingAction = {
                type: "event01-investigate",
                playerId: currentPlayer.id,
                place: "老屋"
            };

            P.gameData = P.STATE.get();

            P.showPendingAction(
                currentPlayer,
                "explore"
            );

            P.showInlineMessage(
                "你選擇調查並開門。請選擇老屋尚未取得的一張卡牌。"
            );

            return;
        }


        /* ---------- 不開門 ---------- */

        if (choice === "keepDoorClosed") {
            if (!P.HISTORY.snapshot()) {
                P.showInlineMessage(
                    "無法保存目前遊戲紀錄，請稍後再試。"
                );

                return;
            }

            const latestPlayer = P.STATE.getPlayer(
                currentPlayer.id
            );

            if (!latestPlayer) {
                P.showInlineMessage("找不到玩家資料。");
                return;
            }

            const message =
                `${latestPlayer.name} 選擇不開門，沒有受到精神值懲罰，也沒有取得卡牌。`;
            P.gameData = P.STATE.get();
            if (!P.queueLog(message) || !P.save()) {
                P.gameData = P.STATE.get();
                P.renderAll();
                P.showInlineMessage("事件行動儲存失敗，已還原操作前狀態。", "error");
                return;
            }

            P.el.actionResult.textContent = message;
            P.renderPlayers();

            return;
        }

        P.showInlineMessage("無效的事件選項。");
    };


    /* ==========================================
       EVENT-01：取消調查
    ========================================== */

    P.cancelEvent01Investigation = function () {
        if (P.rejectEndedGameAction()) return;

        if (P.pendingAction?.type !== "event01-investigate") {
            P.showInlineMessage(
                "目前沒有待取消的三次敲門調查。"
            );

            return;
        }

        const confirmed = window.confirm(
            "確定要取消這次調查嗎？\n\n" +
            "取消後將恢復調查前的精神值，" +
            "並退還守護者已使用的角色能力。"
        );

        if (!confirmed) return;

        // 還原調查前的遊戲狀態
        const undone = P.HISTORY.undo();

        if (!undone || !undone.success) {
            P.showInlineMessage(
                undone?.message ||
                "無法復原調查紀錄，請檢查遊戲歷史紀錄。"
            );

            return;
        }

        // 清除待處理行動
        P.gameData = P.STATE.get();

        P.pendingAction = null;

        P.currentExplorationLocation = null;

        // 清除探索選擇介面
        const explorePicker = P.$("exploreCardPicker");

        const exploreResult = P.$("exploreCardResult");

        if (explorePicker) {
            explorePicker.innerHTML = "";
            explorePicker.hidden = true;
        }

        if (exploreResult) {
            exploreResult.innerHTML = "";
            exploreResult.hidden = true;
        }

        // 更新畫面
        P.renderAll();

        const currentPlayer = P.getActivePlayer();

        if (currentPlayer) {
            P.renderEventActionOptions(currentPlayer);
        }

        P.showInlineMessage(
            "已取消三次敲門調查，精神值及角色能力均已恢復。"
        );
    };


    /* ==========================================
       處理一般玩家行動
    ========================================== */

    P.handlePlayerAction = function (action) {
        if (!P.gameData || P.processing) {
            return;
        }

        if (P.rejectEndedGameAction()) return;
        // 心理干擾尚未處理完，不可開始其他玩家行動
        if (P.gameData.pendingMentalPlayerId) {
            P.showInlineMessage(
                "請先完成目前玩家的心理干擾抽卡及效果處理。"
            );
            return;
        }

        if (P.gameData.currentPhase !== "action") {
            P.showInlineMessage(
                "目前不是玩家行動階段。"
            );

            return;
        }

        if (P.pendingAction) {
            P.showInlineMessage(
                "請先完成目前尚未完成的行動。"
            );

            return;
        }

        const player = P.getActivePlayer();

        if (!player) {
            return;
        }

        if (player.escaped) {
            P.showInlineMessage("已逃離的玩家不能再執行一般行動。");
            P.selectNextPlayer();
            return;
        }

        // MIND-04：限制探索與逃離
        if (
            ["explore", "escape"].includes(action) &&
            !P.checkMentalActionPermission(player, action)
        ) {
            return;
        }

        if (P.playerHasActed(player)) {
            P.showInlineMessage(
                `${player.name} 本回合已完成行動。`
            );

            P.selectNextPlayer();

            return;
        }


        /* ---------- 同行者能力 ---------- */

        if (action === "companion") {
            if (player.role !== "同行者") {
                P.showInlineMessage(
                    "只有同行者可以使用互相扶持。"
                );

                return;
            }

            P.renderCompanionAbilityOptions(player);

            return;
        }


        /* ---------- 探索 ---------- */

        if (action === "explore") {
            P.pendingAction = {
                type: "explore",
                playerId: player.id
            };

            P.showPendingAction(player, "explore");

            return;
        }


        /* ---------- 驗證規則 ---------- */

        if (action === "verify") {
            P.pendingAction = {
                type: "verify",
                playerId: player.id
            };

            P.showPendingAction(player, "verify");

            return;
        }


        /* ---------- 休息 ---------- */

        if (action === "rest") {
            if (!P.HISTORY.snapshot()) {
                P.showInlineMessage(
                    "無法保存目前遊戲紀錄，請稍後再試。"
                );

                return;
            }

            if (player.sanity >= player.maxSanity) {
                P.el.actionResult.textContent =
                    `${player.name} 的精神值已達上限，無法恢復。`;
            } else {
                player.sanity = Math.min(
                    player.maxSanity,
                    player.sanity + 1
                );

                P.el.actionResult.textContent =
                    `${player.name} 休息，精神值恢復 1 點，目前為 ${player.sanity} / ${player.maxSanity || 4}。`;
            }

            player.actions.push({
                round: P.gameData.currentRound,
                action: "休息"
            });

            if (!P.queueLog(P.el.actionResult.textContent) || !P.save()) {
                P.gameData = P.STATE.get();
                P.renderAll();
                P.showInlineMessage("休息結果儲存失敗，已還原操作前狀態。", "error");
                return;
            }

            P.renderPlayers();

            P.finishPlayerAction(player);

            return;
        }


        /* ---------- 逃離 ---------- */

        if (action === "escape") {
            P.handleEscape(player);
        }
    };


    /* ==========================================
       顯示待完成行動
    ========================================== */

    P.showPendingAction = function (player, action) {
        const exploreContainer = P.$("exploreCardPicker");

        const verifyContainer = P.$("verifyCardPicker");

        if (exploreContainer) {
            exploreContainer.innerHTML = "";
            exploreContainer.hidden = false;
        }

        if (verifyContainer) {
            verifyContainer.innerHTML = "";
            verifyContainer.hidden = false;
        }

        if (action === "explore") {
            const eventOptions = P.$("eventActionOptions");

            if (eventOptions) {
                eventOptions.innerHTML = "";
                eventOptions.hidden = true;
            }

            P.renderExplorePicker(player);
        }

        if (action === "verify") {
            P.renderVerifyPicker(player);
        }

        P.el.actionResult.textContent =
            `${player.name} 正在進行${action === "explore" ? "探索" : "驗證規則"}，請完成卡牌選擇及確認。`;
    };


    /* ==========================================
       完成玩家行動
    ========================================== */

    P.finishPlayerAction = function (player) {
        if (!P.gameData || !player) {
            return;
        }

        // 清除待處理行動
        P.pendingAction = null;

        const explorePicker = P.$("exploreCardPicker");
        const exploreResult = P.$("exploreCardResult");
        const verifyPicker = P.$("verifyCardPicker");
        const eventOptions = P.$("eventActionOptions");

        if (explorePicker) {
            explorePicker.innerHTML = "";
            explorePicker.hidden = true;
        }

        if (exploreResult) {
            exploreResult.innerHTML = "";
            exploreResult.hidden = true;
        }

        if (verifyPicker) {
            verifyPicker.innerHTML = "";
            verifyPicker.hidden = true;
        }

        if (eventOptions) {
            eventOptions.innerHTML = "";
            eventOptions.hidden = true;
        }

        // 找出下一位尚未行動的玩家
        const nextIndex = P.gameData.players.findIndex(
            candidate => !P.playerHasActed(candidate)
        );

        if (nextIndex !== -1) {
            const nextPlayer = P.gameData.players[nextIndex];

            if (!P.queueLog(`自動切換至 ${nextPlayer.name}。`) || !P.save()) {
                P.gameData = P.STATE.get();
                P.renderAll();
                P.showInlineMessage("玩家切換儲存失敗，已還原操作前狀態。", "error");
                return;
            }

            P.renderPlayers();
            P.renderInventory();
            P.renderPhase();
            P.el.activePlayer.value = String(nextIndex);
            P.renderEventActionOptions(nextPlayer);
            P.renderCompanionAbilityOptions(nextPlayer);
            P.el.actionResult.textContent =
                `${player.name} 已完成行動。下一位是 ${nextPlayer.name}（${nextPlayer.role}）。`;

        } else {
            // 所有人完成行動，進入結算
            P.gameData.currentPhase = "settlement";

            if (!P.queueLog(`第 ${P.gameData.currentRound} 回合所有玩家已完成行動，進入結算階段。`) || !P.save()) {
                P.gameData = P.STATE.get();
                P.renderAll();
                P.showInlineMessage("階段切換儲存失敗，已還原操作前狀態。", "error");
                return;
            }

            P.renderAll();
            P.el.actionResult.textContent =
                "所有玩家都已完成本回合行動，系統自動進入結算階段。";
        }
    };


    /* ==========================================
       切換下一位尚未行動的玩家
    ========================================== */
    if (P.gameData?.pendingMentalPlayerId) {
        return;
    }
    P.selectNextPlayer = function () {
        if (!P.gameData || !P.el?.activePlayer) {
            return;
        }

        const nextIndex = P.gameData.players.findIndex(
            player => !P.playerHasActed(player)
        );

        if (nextIndex !== -1) {
            P.el.activePlayer.value = String(nextIndex);

            const nextPlayer = P.gameData.players[nextIndex];

            P.renderInventory();

            P.renderPlayers();

            P.renderPhase();

            P.renderEventActionOptions(nextPlayer);

            P.renderCompanionAbilityOptions(nextPlayer);
        }
    };


    /* ==========================================
       逃離條件
    ========================================== */

    P.handleEscape = function (player) {
        if (!P.gameData || !player) {
            return;
        }

        if (P.rejectEndedGameAction()) return;

        // 取得最新玩家資料
        const currentPlayer = P.STATE.getPlayer(player.id);

        if (!currentPlayer) {
            P.showInlineMessage("找不到玩家資料。");
            return;
        }
        // MIND-04：即使直接呼叫逃離函式，也不能繞過限制
        if (
            !P.checkMentalActionPermission(
                currentPlayer,
                "escape"
            )
        ) {
            return;
        }
        // 防止重複逃生
        if (currentPlayer.escaped) {
            P.showInlineMessage(
                "這名玩家已經成功逃離村莊。"
            );

            return;
        }

        // 確認玩家尚未完成本回合行動
        if (P.playerHasActed(currentPlayer)) {
            P.showInlineMessage(
                "這名玩家本回合已經完成行動。"
            );

            return;
        }

        // 使用統一的逃生條件判定
        const escapeResult = P.EFFECTS.checkEscapeConditions();

        if (!escapeResult.success) {
            P.showInlineMessage(
                `目前尚未符合逃離條件：\n\n${escapeResult.missing
                    .map(item => "・" + item)
                    .join("\n")}`
            );

            return;
        }

        // 確認資料正確後，才建立操作前快照
        const stateBefore = JSON.parse(JSON.stringify(P.gameData));

        if (!P.HISTORY.snapshot()) {
            P.showInlineMessage(
                "無法保存目前遊戲紀錄，請稍後再試。"
            );

            return;
        }

        // 正式逃離
        currentPlayer.escaped = true;

        currentPlayer.actions.push({
            round: P.gameData.currentRound,
            action: "正式逃離"
        });

        // 同步取得最新遊戲狀態
        P.gameData = P.STATE.get();

        const endingResult = P.EFFECTS.resolveGameEnding("escape");

        if (!endingResult.success) {
            P.showInlineMessage(endingResult.message);
            return;
        }

        P.gameData = P.STATE.get();

        let event12Result = { success: true, handled: false };
        if (endingResult.ended && endingResult.gameStatus === "won") {
            event12Result = P.resolveEvent12AtRoundEnd();
            if (!event12Result.success) {
                P.STATE.set(stateBefore);
                P.gameData = P.STATE.get();
                P.renderAll();
                P.showInlineMessage(event12Result.message || "EVENT-12 結算失敗，狀態已還原。", "error");
                return;
            }
        }

        const escapeLogQueued = P.queueLog(`${currentPlayer.name} 執行正式逃離行動。`);
        const endingLogQueued = !endingResult.ended || endingResult.alreadyEnded
            ? true
            : P.queueLog(endingResult.message);
        const event12LogQueued = !event12Result.handled || P.queueLog(event12Result.message);
        if (!escapeLogQueued || !endingLogQueued || !event12LogQueued || !P.save()) {
            if (event12Result.handled) {
                P.STATE.set(stateBefore);
            }
            P.gameData = P.STATE.get();
            P.renderAll();
            P.showInlineMessage("逃離結果儲存失敗，已還原操作前狀態。", "error");
            return;
        }

        // 顯示逃生結果
        if (endingResult.ended && endingResult.endingType === "truth") {
            P.showInlineMessage(
                "全隊成功逃離，並揭開真相！"
            );
        } else if (endingResult.ended) {
            P.showInlineMessage("全隊成功逃離！");
        } else {
            P.showInlineMessage(
                `${currentPlayer.name} 成功逃離！`
            );
        }

        // 完成玩家行動
        P.finishPlayerAction(currentPlayer);
    };


    /* ==========================================
       綁定行動按鈕
    ========================================== */

    P.initActions = function () {
        if (
            !P.el?.actionArea ||
            !P.el?.activePlayer
        ) {
            console.error("玩家行動介面尚未初始化。");
            return;
        }

        P.el.actionArea
            .querySelectorAll("[data-action]")
            .forEach(button => {
                button.addEventListener("click", () => {
                    P.handlePlayerAction(
                        button.dataset.action
                    );
                });
            });

        P.el.activePlayer.addEventListener("change", () => {
            const player = P.getActivePlayer();

            P.renderEventActionOptions(player);

            P.renderCompanionAbilityOptions(player);
        });
    };

})();

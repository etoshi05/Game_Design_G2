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
       精神值損失後檢查心理干擾

       由精神值效果模組呼叫：
       P.triggerMentalInterference(playerId, reason)

       只要實際損失精神值後低於或等於 2，
       且本回合尚未抽過，就觸發心理干擾。
    ========================================== */

    P.triggerMentalInterference = function (
        playerId,
        reason = "精神值降低"
    ) {
        if (!P.gameData) return false;

        P.initMentalData();

        const player = P.STATE.getPlayer(playerId);

        if (!player) return false;

        // 精神值高於 2 不觸發
        if (player.sanity > 2) {
            return false;
        }

        // 本回合已經抽過，不可重複抽取
        if (P.hasDrawnMentalCard(player)) {
            return false;
        }

        // 標記本回合已觸發
        player.mentalDrawnRound =
            P.gameData.currentRound;

        // 建立待抽卡紀錄
        P.gameData.pendingMentalPlayerId =
            player.id;

        P.gameData.pendingMentalReason =
            reason;

        P.gameData = P.STATE.get();

        P.save();

        P.addLog(
            `${player.name} 因${reason}，精神值降至 ${player.sanity}，觸發心理干擾。`
        );

        P.renderMentalPicker(player);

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

        const player = P.STATE.getPlayer(playerId);

        if (!player) {
            P.showInlineMessage(
                "找不到玩家資料。"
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

        if (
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
            P.renderMentalCluePicker(
                currentPlayer,
                card
            );

            return;
        }


        /* ==========================================
           儲存心理干擾結果
        ========================================== */

        P.gameData.pendingMentalPlayerId = null;
        P.gameData.pendingMentalReason = null;

        P.gameData = P.STATE.get();

        if (!P.save()) {
            P.STATE.set(stateBeforeMental);

            P.gameData = P.STATE.get();

            P.showInlineMessage(
                "心理干擾卡儲存失敗，已還原原本的遊戲狀態。"
            );

            return;
        }


        /* ---------- 記錄遊戲紀錄 ---------- */

        P.addLog(
            `${currentPlayer.name} 抽取心理干擾卡：${card.id}｜${card.name}。`
        );

        P.addLog(
            `心理干擾效果：${card.description}`
        );


        /* ---------- 顯示效果 ---------- */

        P.showInlineMessage(
            `${card.name}\n\n${card.description}`
        );


        /* ---------- 關閉選擇介面 ---------- */

        P.closeMentalPicker();

        P.renderAll();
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

            const stateBeforeReveal = JSON.parse(
                JSON.stringify(P.STATE.get())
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

            P.gameData.pendingMentalPlayerId = null;
            P.gameData.pendingMentalReason = null;

            P.gameData = P.STATE.get();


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

            P.addLog(
                `${currentPlayer.name} 因 MIND-06 公開線索卡：${clue.id}｜${clue.name}。`
            );

            P.addLog(
                `${currentPlayer.name} 因最後的清醒，精神值減少 1 點，目前為 ${currentPlayer.sanity}。`
            );


            /* ---------- 關閉介面 ---------- */

            P.closeMentalPicker();

            P.renderAll();

            P.showInlineMessage(
                `已公開線索：${clue.name}\n\n精神值減少 1 點，目前為 ${currentPlayer.sanity}。`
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
       回合開始時重置心理干擾卡

       心理干擾卡在下一回合開始時回到牌堆。
       每位玩家也可以在新回合再次觸發。
    ========================================== */

    P.resetMentalEffectsForNewRound = function () {
        if (!P.gameData) return;

        P.initMentalData();

        P.gameData.players.forEach(player => {
            player.mentalEffects =
                player.mentalEffects.filter(effect =>
                    effect.duration !== "current-round"
                );

            player.mentalDrawnRound = null;
        });

        // 心理干擾卡回到牌堆
        P.gameData.usedMentalCards = [];

        P.gameData.pendingMentalPlayerId = null;
        P.gameData.pendingMentalReason = null;

        P.save();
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
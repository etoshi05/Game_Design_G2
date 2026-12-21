/* ==========================================
   NIGHT ROAD｜事件卡管理
   檔案：play-events.js

   負責功能：
   1. 主持人選擇事件卡
   2. 守夜人｜預知能力
   3. 確認事件卡
   4. 進入討論階段
========================================== */

(() => {
    const P = window.NIGHTROAD_PLAY;

    if (!P) {
        console.error("NIGHTROAD_PLAY 尚未載入。");
        return;
    }


    /* ==========================================
       事件卡選擇
    ========================================== */

    P.renderEventPicker = function () {
        const container = P.$("eventCardPicker");

        if (!container) return;

        P.createCardPicker({
            title: "主持人：選擇實體抽到的事件卡",
            category: "事件卡",
            container,

            onConfirm(card) {
                P.confirmEventCard(card);
            }
        });


        /* ==========================================
           守夜人｜預知能力
        ========================================== */

        const watcher = P.gameData?.players?.find(
            player => player.role === "守夜人"
        );

        if (!watcher || watcher.specialAbility?.used) {
            return;
        }

        const abilityBox = P.makeElement(
            "div",
            "card-picker"
        );

        const title = P.makeElement(
            "h3",
            "",
            "守夜人｜預知"
        );

        const instruction = P.makeElement(
            "p",
            "",
            "每場遊戲限使用一次。選擇一張尚未使用的事件卡，查看內容後將實體卡放回原位。"
        );

        const select = P.makeElement("select");

        select.className = "setup-field-select";

        P.SELECTOR.renderSelect(
            select,
            "事件卡"
        );

        const detail = P.makeElement(
            "div",
            "selected-card-detail"
        );

        const button = P.makeElement(
            "button",
            "primary-btn",
            "確認查看事件卡"
        );

        button.type = "button";
        button.disabled = true;


        /* ---------- 選擇預知事件卡 ---------- */

        select.addEventListener("change", () => {
            const card = P.SELECTOR.getCard(
                select.value
            );

            detail.innerHTML = "";

            button.disabled =
                !card ||
                P.gameData.usedEvents.includes(card.id);

            if (card) {
                P.SELECTOR.renderCardDetail(
                    card,
                    detail
                );
            }
        });


        /* ---------- 使用預知能力 ---------- */

        button.addEventListener("click", () => {
            const card = P.SELECTOR.getCard(
                select.value
            );

            if (!card) {
                P.showInlineMessage(
                    "請先選擇事件卡。"
                );

                return;
            }

            if (P.gameData.usedEvents.includes(card.id)) {
                P.showInlineMessage(
                    "這張事件卡已經使用過，請選擇其他卡牌。"
                );

                return;
            }


            // 備份使用能力前的遊戲狀態
            const stateBeforeAbility = JSON.parse(
                JSON.stringify(P.STATE.get())
            );

            const currentWatcher = P.STATE.getPlayer(
                watcher.id
            );

            if (
                !currentWatcher ||
                currentWatcher.specialAbility?.used
            ) {
                P.showInlineMessage(
                    "守夜人的預知能力已經使用過。"
                );

                return;
            }


            // 建立操作前紀錄
            if (!P.HISTORY.snapshot()) {
                P.showInlineMessage(
                    "無法建立操作前紀錄，暫時不能使用預知能力。"
                );

                return;
            }


            // 標記能力已使用
            if (!currentWatcher.specialAbility) {
                currentWatcher.specialAbility = {
                    used: false
                };
            }

            currentWatcher.specialAbility.used = true;


            // 記錄角色行動
            if (!Array.isArray(currentWatcher.actions)) {
                currentWatcher.actions = [];
            }

            currentWatcher.actions.push({
                round: P.gameData.currentRound,
                action: "使用特殊能力",
                ability: "預知",
                cardId: card.id
            });

            const abilityLog = `守夜人使用預知能力，查看事件卡 ${card.id}，並將卡牌放回原位。`;
            if (!P.queueLog(abilityLog)) {
                P.gameData = P.STATE.get();
                P.showInlineMessage("預知能力紀錄無法建立，操作未完成。", "error");
                return;
            }


            // 更新遊戲狀態
            P.gameData = P.STATE.get();


            // 儲存遊戲
            if (!P.save()) {
                P.STATE.set(stateBeforeAbility);
                P.gameData = P.STATE.get();

                P.showInlineMessage(
                    "預知能力使用紀錄儲存失敗，已還原原本的遊戲狀態。"
                );

                return;
            }


            P.showInlineMessage(
                `守夜人已使用預知能力，查看的事件卡為：${card.id}。`
            );


            // 更新畫面
            P.renderEventPicker();
            P.renderAll();
        });


        abilityBox.append(
            title,
            instruction,
            select,
            detail,
            button
        );

        container.appendChild(abilityBox);
    };


    /* ==========================================
       確認事件卡
    ========================================== */

    P.confirmEventCard = function (card) {
        if (!P.gameData || !card) {
            return;
        }

        if (P.rejectEndedGameAction()) return;

        if (P.gameData.usedEvents.includes(card.id)) {
            P.showInlineMessage(
                "這張事件卡本局已經使用過，請選擇其他卡牌。"
            );

            return;
        }


        // 備份目前遊戲狀態
        const stateBeforeEvent = JSON.parse(
            JSON.stringify(P.STATE.get())
        );


        // 建立操作前紀錄
        if (!P.HISTORY.snapshot()) {
            P.showInlineMessage(
                "無法建立事件卡操作前紀錄，請稍後再試。"
            );

            return;
        }


        // 記錄事件卡
        P.gameData.usedEvents.push(card.id);

        P.gameData.currentEvent = card.id;

        P.gameData.currentPhase = "discussion";

        P.queueLog(`第 ${P.gameData.currentRound} 回合抽取事件卡：${card.id}。`);
        P.queueLog("事件卡確認完成，自動進入討論階段。");


        // 儲存遊戲
        if (!P.save()) {
            P.STATE.set(stateBeforeEvent);
            P.gameData = P.STATE.get();

            P.showInlineMessage(
                "事件卡儲存失敗，已還原原本的遊戲狀態。"
            );

            return;
        }


        // 更新探索結果區
        const detail = P.$("exploreCardResult");

        if (detail) {
            detail.innerHTML = "";

            P.SELECTOR.renderCardDetail(
                card,
                detail
            );
        }



        // 更新畫面
        P.renderAll();

        P.renderEventPicker();
    };

})();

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

        const dispatchStart = P.EFFECTS.beginEventResolution(card);
        if (!dispatchStart.success) {
            P.STATE.set(stateBeforeEvent);
            P.gameData = P.STATE.get();
            P.showInlineMessage(dispatchStart.message);
            return;
        }

        const dispatched = P.EFFECTS.dispatchEvent("onReveal", {
            deferSave: true
        });
        if (!dispatched.success) {
            P.STATE.set(stateBeforeEvent);
            P.gameData = P.STATE.get();
            P.showInlineMessage(dispatched.message);
            return;
        }

        const eventLogsQueued =
            P.queueLog(`第 ${P.gameData.currentRound} 回合抽取事件卡：${card.id}。`) &&
            P.queueLog("事件卡確認完成，自動進入討論階段。");
        if (!eventLogsQueued) {
            P.STATE.set(stateBeforeEvent);
            P.gameData = P.STATE.get();
            P.showInlineMessage("事件操作紀錄建立失敗，已還原原本狀態。");
            return;
        }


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
        P.renderEventResolution();
    };

    /* ---------- 可續接事件選擇 UI ---------- */

    P.renderEventResolution = function () {
        const session = P.EFFECTS.getEventResolution();
        if (!session || !["waiting", "completed"].includes(session.status)) {
            if (P.pendingAction?.type === "event-resolution") {
                P.pendingAction = null;
            }
            return;
        }

        const container = P.$("eventCardResult");
        if (!container) return;
        const currentCard = P.DATA.find(session.eventId);
        if (currentCard) {
            if (P.el?.eventTitle) P.el.eventTitle.textContent = currentCard.name;
            if (P.el?.eventDescription) P.el.eventDescription.textContent = currentCard.description;
        }

        const appendEvent11PublicClues = panel => {
            if (session.eventId !== "EVENT-11" || !Array.isArray(session.event11PublicClues)) return;
            const publicList = P.makeElement("div", "event11-public-clues");
            publicList.dataset.event11Public = "true";
            publicList.appendChild(P.makeElement("h4", "", "公開線索卡名稱"));
            session.event11PublicClues.forEach(entry => {
                const row = P.makeElement("p", "event11-public-player");
                row.dataset.playerId = String(entry.playerId);
                const names = Array.isArray(entry.clues)
                    ? entry.clues.map(clue => clue.name).filter(Boolean)
                    : [];
                row.textContent = names.length
                    ? `${entry.playerName}：${names.join("、")}`
                    : `${entry.playerName}：目前沒有持有線索卡`;
                publicList.appendChild(row);
            });
            panel.appendChild(publicList);
        };

        if (session.status === "completed") {
            P.pendingAction = null;
            container.hidden = false;
            container.innerHTML = "";
            const panel = P.makeElement("div", "card-picker");
            const card = P.DATA.find(session.eventId);
            panel.append(
                P.makeElement("h3", "", `${card?.name || session.eventId}｜事件結算完成`),
                P.makeElement("p", "", session.resultSummary || "事件效果已完成。")
            );
            appendEvent11PublicClues(panel);
            container.appendChild(panel);
            return;
        }

        const playerId = session.pendingPlayerIds[
            session.currentPlayerIndex
        ];
        const player = P.STATE.getPlayer(playerId);
        if (!player) {
            P.showInlineMessage("事件待處理玩家資料不存在，請檢查存檔。");
            return;
        }

        if (session.eventId === "EVENT-11" && session.queueKind === "mental-card") {
            container.hidden = false;
            container.innerHTML = "";
            const panel = P.makeElement("div", "card-picker");
            panel.appendChild(P.makeElement("h3", "", "EVENT-11 公開結果"));
            appendEvent11PublicClues(panel);
            container.appendChild(panel);
        }

        if (session.queueKind === "mental-card") {
            if (P.gameData.pendingMentalCardId) {
                const card = P.getMentalCard(P.gameData.pendingMentalCardId);
                if (card) P.renderMentalCluePicker(player, card);
            } else {
                P.renderMentalPicker(player);
            }
            return;
        }

        P.pendingAction = {
            type: "event-resolution",
            eventId: session.eventId,
            playerId
        };

        container.hidden = false;
        container.innerHTML = "";

        const panel = P.makeElement("div", "card-picker");
        panel.append(
            P.makeElement("h3", "", `事件處理｜${player.name}`),
            P.makeElement("p", "", session.prompt || "請完成目前事件選擇。")
        );

        if (session.eventId === "EVENT-02") {
            panel.append(P.makeElement(
                "p",
                "",
                `RULE-01 驗證狀態：已驗證｜請主持人依玩家實際行為判斷 ${player.name} 是否遵守。`
            ));
        }

        if (session.eventId === "EVENT-10") {
            const hostJudgment = typeof session.event10Judgment !== "boolean";
            const select = P.makeElement("select", "setup-field-select");
            select.dataset.event10Select = hostJudgment ? "judgment" : "player-choice";
            const placeholder = P.makeElement("option", "", hostJudgment
                ? "請選擇本次事件判定"
                : "請選擇玩家行動");
            placeholder.value = "";
            select.appendChild(placeholder);
            session.choiceOptions.forEach(option => {
                const value = typeof option === "object" ? option.value : option;
                const label = typeof option === "object"
                    ? option.label || option.value
                    : option;
                const element = P.makeElement("option", "", String(label));
                element.value = String(value);
                select.appendChild(element);
            });

            const confirm = P.makeElement("button", "primary-btn", "確認選擇");
            confirm.type = "button";
            confirm.dataset.event10Confirm = hostJudgment ? "judgment" : "player-choice";
            confirm.disabled = session.choiceOptions.length === 0;
            select.addEventListener("change", () => {
                confirm.disabled = !select.value;
            });
            confirm.addEventListener("click", () => {
                if (P.rejectEndedGameAction()) return;
                const result = P.EFFECTS.submitEventChoice(playerId, select.value);
                P.gameData = P.STATE.get();
                if (!result.success) {
                    P.showInlineMessage(result.message);
                    return;
                }
                P.pendingAction = null;
                P.renderAll();
                P.renderEventResolution();
            });

            if (hostJudgment) {
                panel.dataset.event10Stage = "host-judgment";
                panel.querySelector("h3").textContent = "主持人判定 EVENT-10";
                panel.append(
                    P.makeElement("p", "", "此判定只用於本次事件，不會改變 RULE-10 的驗證狀態。"),
                    select,
                    confirm
                );
            } else {
                panel.dataset.event10Stage = "player-choice";
                panel.append(select, confirm);
            }
            container.appendChild(panel);
            return;
        }

        if (session.eventId === "EVENT-01") {
            const actionSelect = P.makeElement("select", "setup-field-select");
            const actionPlaceholder = P.makeElement("option", "", "選擇開門或不開門");
            actionPlaceholder.value = "";
            actionSelect.appendChild(actionPlaceholder);
            const noOption = P.makeElement("option", "", "不開門｜不扣精神、不消耗行動");
            noOption.value = "none";
            actionSelect.appendChild(noOption);
            const openOption = P.makeElement("option", "", "開門調查｜指定老屋玩家並取得一張線索卡");
            openOption.value = "open";
            actionSelect.appendChild(openOption);

            const playerSelect = P.makeElement("select", "setup-field-select");
            const playerPlaceholder = P.makeElement("option", "", "選擇調查玩家");
            playerPlaceholder.value = "";
            playerSelect.appendChild(playerPlaceholder);
            const cardSelect = P.makeElement("select", "setup-field-select");
            const cardPlaceholder = P.makeElement("option", "", "選擇實際取得的線索卡");
            cardPlaceholder.value = "";
            cardSelect.appendChild(cardPlaceholder);
            const summary = P.makeElement("p", "", "請選擇事件處理方式。");
            const openOptions = session.choiceOptions
                .map(option => typeof option === "object" ? option : { value: option })
                .filter(option => String(option.value).startsWith("open:"));
            const playerIds = [...new Set(openOptions.map(option => String(option.value).split(":")[1]))];
            playerIds.forEach(id => {
                const target = P.STATE.getPlayer(id);
                if (!target) return;
                const option = P.makeElement("option", "", target.name);
                option.value = id;
                playerSelect.appendChild(option);
            });
            const updateCards = () => {
                cardSelect.innerHTML = "";
                cardSelect.appendChild(cardPlaceholder.cloneNode(true));
                const matches = openOptions.filter(option =>
                    String(option.value).split(":")[1] === playerSelect.value
                );
                matches.forEach(choice => {
                    const clueId = String(choice.value).split(":")[2];
                    const clue = P.DATA.find(clueId);
                    const option = P.makeElement("option", "", `${clueId}｜${clue?.name || "線索卡"}`);
                    option.value = clueId;
                    cardSelect.appendChild(option);
                });
                updateSummary();
            };
            const updateSummary = () => {
                if (actionSelect.value === "none") {
                    summary.textContent = "不開門：不取得卡牌、不扣精神值、不消耗本回合行動。";
                } else if (actionSelect.value === "open" && playerSelect.value && cardSelect.value) {
                    const target = P.STATE.getPlayer(playerSelect.value);
                    const clue = P.DATA.find(cardSelect.value);
                    summary.textContent = `開門調查：${target?.name || "指定玩家"} 取得 ${clue?.name || cardSelect.value}，精神值 -1，消耗本回合一次行動。`;
                } else {
                    summary.textContent = "開門調查需指定老屋玩家及一張尚未取得的線索卡。";
                }
            };
            playerSelect.addEventListener("change", updateCards);
            const confirm = P.makeElement("button", "primary-btn", "確認事件處理");
            confirm.type = "button";
            confirm.disabled = true;
            actionSelect.addEventListener("change", () => {
                const opening = actionSelect.value === "open";
                playerSelect.hidden = !opening;
                cardSelect.hidden = !opening;
                confirm.disabled = opening
                    ? !playerSelect.value || !cardSelect.value
                    : actionSelect.value !== "none";
                updateSummary();
            });
            [playerSelect, cardSelect].forEach(select => select.addEventListener("change", () => {
                confirm.disabled = actionSelect.value === "open"
                    ? !playerSelect.value || !cardSelect.value
                    : actionSelect.value !== "none";
                updateSummary();
            }));
            playerSelect.hidden = true;
            cardSelect.hidden = true;
            confirm.addEventListener("click", () => {
                const choice = actionSelect.value === "none"
                    ? "none"
                    : `open:${playerSelect.value}:${cardSelect.value}`;
                const result = P.EFFECTS.submitEventChoice(playerId, choice);
                P.gameData = P.STATE.get();
                if (!result.success) {
                    P.showInlineMessage(result.message);
                    return;
                }
                P.pendingAction = null;
                P.renderAll();
                P.renderEventResolution();
            });
            panel.append(actionSelect, playerSelect, cardSelect, summary, confirm);
            container.appendChild(panel);
            return;
        }

        const select = P.makeElement("select", "setup-field-select");
        const placeholder = P.makeElement("option", "", "請選擇");
        placeholder.value = "";
        select.appendChild(placeholder);
        session.choiceOptions.forEach(option => {
            const value = typeof option === "object" ? option.value : option;
            const label = typeof option === "object"
                ? option.label || option.value
                : option;
            const element = P.makeElement("option", "", String(label));
            element.value = String(value);
            select.appendChild(element);
        });

        const confirm = P.makeElement("button", "primary-btn", "確認事件選擇");
        confirm.type = "button";
        confirm.disabled = session.choiceOptions.length === 0;
        select.addEventListener("change", () => {
            confirm.disabled = !select.value;
        });
        confirm.addEventListener("click", () => {
            if (P.rejectEndedGameAction()) return;
            const result = P.EFFECTS.submitEventChoice(playerId, select.value);
            P.gameData = P.STATE.get();
            if (!result.success) {
                P.showInlineMessage(result.message);
                return;
            }
            P.pendingAction = null;
            P.renderAll();
            P.renderEventResolution();
        });

        panel.append(select, confirm);
        container.appendChild(panel);
    };

    P.restoreEventResolution = function () {
        const result = P.EFFECTS.resumeEventResolution();
        P.gameData = P.STATE.get();
        if (!result.success) {
            P.showInlineMessage(result.message);
            return false;
        }
        P.renderEventResolution();
        return true;
    };

})();

/* ==========================================
   NIGHT ROAD｜遊戲畫面更新
   檔案：play-render.js
========================================== */

(() => {
    const P = window.NIGHTROAD_PLAY;


    /* ---------- 遊戲紀錄畫面 ---------- */

    P.renderLogs = function () {
        const el = P.el;

        el.gameLog.innerHTML = "";

        if (
            !P.gameData ||
            !Array.isArray(P.gameData.logs) ||
            !P.gameData.logs.length
        ) {
            el.gameLog.appendChild(
                P.makeElement("p", "", "— 尚無遊戲紀錄。")
            );

            return;
        }

        [...P.gameData.logs].reverse().forEach(log => {
            const row = P.makeElement(
                "p",
                "",
                `— [${log.time}] ${log.message}`
            );

            el.gameLog.appendChild(row);
        });
    };


    /* ---------- 隱藏規則畫面 ---------- */

    P.renderSetupRuleCounts = function () {
        if (!P.RULE_COUNTS) return;

        document.querySelectorAll("[data-rule-count]")
            .forEach(node => {
                const type = node.dataset.ruleCount;
                const count = P.RULE_COUNTS[type];

                if (Number.isInteger(count)) {
                    node.textContent = String(count);
                }
            });
    };

    P.renderRules = function () {
        const gameData = P.gameData;
        const el = P.el;

        if (!gameData) return;

        const counts = {
            true: 0,
            false: 0,
            conditional: 0
        };

        if (!Array.isArray(gameData.hiddenRules)) {
            gameData.hiddenRules = [];
        }

        gameData.hiddenRules.forEach(rule => {
            if (Object.prototype.hasOwnProperty.call(counts, rule.type)) {
                counts[rule.type]++;
            }
        });

        el.ruleSummary.innerHTML = "";

        const summaryItems = [
            {
                key: "true",
                name: "真規則",
                className: "true-count"
            },
            {
                key: "false",
                name: "假規則",
                className: "false-count"
            },
            {
                key: "conditional",
                name: "條件規則",
                className: "conditional-count"
            }
        ];

        summaryItems.forEach(item => {
            const card = P.makeElement(
                "div",
                `rule-count-card ${item.className}`
            );

            card.append(
                P.makeElement("span", "", item.name),
                P.makeElement(
                    "strong",
                    "",
                    String(counts[item.key])
                ),
                P.makeElement("small", "", "張")
            );

            el.ruleSummary.appendChild(card);
        });

        el.ruleList.innerHTML = "";

        const formatConditionRule = condition => {
            if (!condition || typeof condition !== "object") {
                return "\u689d\u4ef6\u8cc7\u6599\u4e0d\u5b8c\u6574";
            }

            let triggerText;

            switch (condition.type) {
                case "player-sanity-lte":
                    triggerText =
                        `\u7cbe\u795e\u503c\u5c0f\u65bc\u6216\u7b49\u65bc ${condition.value} \u9ede\u6642\u751f\u6548`;
                    break;

                case "player-has-clue": {
                    const clue = P.DATA?.clues?.find(
                        card => card.id === condition.clueId
                    );
                    const clueName = condition.clueId === "CLUE-09"
                        ? "\u300c\u88ab\u907a\u5fd8\u7684\u8eca\u7968\u300d"
                        : clue?.name
                            ? `\u300c${clue.name}\u300d`
                        : "";
                    triggerText =
                        `\u53d6\u5f97 ${condition.clueId}${clueName} \u6642\u751f\u6548`;
                    break;
                }

                case "all-escape-conditions-met":
                    triggerText =
                        "\u9054\u6210\u4e09\u9805\u9003\u812b\u689d\u4ef6\u6642\u751f\u6548";
                    break;

                default:
                    triggerText = condition.description ||
                        "\u689d\u4ef6\u985e\u578b\u5c1a\u672a\u8a2d\u5b9a";
            }

            const resultText = condition.result === true
                ? "\u771f"
                : condition.result === false
                    ? "\u5047"
                    : "\u5224\u5b9a\u7d50\u679c\u5c1a\u672a\u8a2d\u5b9a";

            return `\u89f8\u767c\u689d\u4ef6\uff1a${triggerText}\uff1b\u7b26\u5408\u6642\u5224\u5b9a\u70ba${resultText}`;
        };

        gameData.hiddenRules.forEach(rule => {
            const row = P.makeElement(
                "div",
                "rule-item"
            );

            const name = P.makeElement(
                "strong",
                "",
                `${rule.id}｜${rule.name || "未命名規則"}`
            );

            const typeName = {
                true: "真規則",
                false: "假規則",
                conditional: "條件規則"
            }[rule.type];

            const type = P.makeElement(
                "span",
                `rule-type ${rule.type}`,
                typeName
            );

            row.append(name, type);

            if (rule.type === "conditional") {
                row.appendChild(
                    P.makeElement(
                        "small",
                        "rule-condition-details",
                        formatConditionRule(rule.condition)
                    )
                );
            }

            el.ruleList.appendChild(row);
        });
    };


    /* ---------- 玩家狀態畫面 ---------- */

    P.renderPlayers = function () {
        const gameData = P.gameData;
        const el = P.el;

        if (!gameData) return;

        el.playerGrid.innerHTML = "";
        el.activePlayer.innerHTML = "";

        gameData.players.forEach((player, index) => {
            const card = P.makeElement(
                "div",
                "player-card"
            );

            const hasActed = P.playerHasActed(player);

            const firstUnacted = gameData.players.findIndex(
                p => !P.playerHasActed(p)
            );

            const isCurrentPlayer =
                gameData.currentPhase === "action" &&
                index === firstUnacted;

            if (gameData.currentPhase === "action") {
                if (hasActed) {
                    card.classList.add("player-acted");
                } else if (isCurrentPlayer) {
                    card.classList.add("player-current");
                } else {
                    card.classList.add("player-waiting");
                }
            }

            const top = P.makeElement(
                "div",
                "player-card-top"
            );

            const identity = P.makeElement("div");

            identity.append(
                P.makeElement("h3", "", player.name),
                P.makeElement("div", "player-role", player.role)
            );
            // 顯示上一回合結束時的位置
            const previousLocation = player.previousRoundLocation || "尚無紀錄";

            const locationBadge = P.makeElement(
                "div",
                "player-location-badge",
                `上一回合：${previousLocation}`
            );

            const statusText =
                player.escaped
                    ? "已逃離"
                    : gameData.currentPhase !== "action"
                    ? ""
                    : hasActed
                        ? "已完成"
                        : isCurrentPlayer
                            ? "目前行動"
                            : "尚未行動";

            const status = P.makeElement(
                "span",
                "player-action-status",
                statusText
            );

            top.append(
                identity,
                locationBadge,
                status,
                P.makeElement(
                    "span",
                    "",
                    `${player.sanity} / ${player.maxSanity || 4}`
                )
            );

            const line = P.makeElement(
                "div",
                "sanity-line"
            );

            line.append(
                P.makeElement("span", "", "精神值"),
                P.makeElement(
                    "span",
                    "",
                    `${player.sanity} 點`
                )
            );

            const bar = P.makeElement(
                "div",
                "sanity-bar"
            );

            const fill = P.makeElement("span");

            fill.style.width =
                `${Math.max(
                    0,
                    Math.min(100, player.sanity / (player.maxSanity || 4) * 100)
                )}%`;

            bar.appendChild(fill);

            const detail = P.makeElement(
                "div",
                "player-detail",
                `道具：${player.items.length} 件｜線索：${player.clues.length} 張`
            );

            // 角色特殊能力狀態
            const abilityNames = {
                "守夜人": "預知",
                "記錄者": "交叉比對",
                "引路人": "尋找方向",
                "同行者": "互相扶持",
                "守護者": "穩定心神",
                "探路者": "深入搜尋"
            };

            const abilityName = abilityNames[player.role] || "特殊能力";
            const abilityUsed = player.specialAbility?.used === true;

            const abilityStatus = P.makeElement(
                "div",
                `player-ability-status ${abilityUsed ? "ability-used" : "ability-available"}`,
                `${abilityName}：${abilityUsed ? "已使用" : "尚未使用"}`
            );

            // 顯示目前回合的心理干擾狀態
            const mentalEffects =
                typeof P.getMentalEffects === "function"
                    ? P.getMentalEffects(player)
                    : [];

            // 心理干擾狀態與主持人提醒
            const mentalMessages = mentalEffects.map(mentalEffect => {
                const type = mentalEffect.effect?.type;

                const messages = {
                    "restrict-clue-reveal":
                        "本回合不可主動公開線索，但可以回答隊友問題。",
                    "restrict-unverified-rule":
                        "本回合不可使用或宣稱未驗證規則。",
                    "require-teammate-location":
                        "本回合探索必須選擇有隊友所在的地點。",
                    "restrict-actions":
                        "本回合不可探索或逃離。",
                    "restrict-event-hints":
                        "本回合不可將事件提示視為正式逃生線索。"
                };

                return `${mentalEffect.name}：${messages[type] || "請依心理干擾卡效果執行。"}`;
            });

            const mentalStatus = P.makeElement(
                "div",
                "player-mental-status",
                mentalEffects.length
                    ? `心理干擾：\n${mentalMessages.join("\n")}`
                    : "心理干擾：無"
            );

            if (mentalEffects.length > 0) {
                mentalStatus.classList.add("mental-effect-active");
            }

            // 顯示已公開的線索
            const publicClueRecords = Array.isArray(gameData.publicClues)
                ? gameData.publicClues.filter(item =>
                    item.playerId === player.id
                )
                : [];

            const publicClueStatus = P.makeElement(
                "div",
                "player-public-clues"
            );

            publicClueStatus.appendChild(
                P.makeElement("strong", "", "已公開線索：")
            );

            if (publicClueRecords.length > 0) {
                publicClueRecords.forEach(record => {
                    const clue = P.DATA.find(record.cardId);

                    if (clue) {
                        publicClueStatus.appendChild(
                            P.makeElement(
                                "div",
                                "public-clue-item",
                                `${clue.id}｜${clue.name}`
                            )
                        );
                    }
                });
            } else {
                publicClueStatus.appendChild(
                    P.makeElement("span", "", "無")
                );
            }

            card.append(
                top,
                line,
                bar,
                detail,
                abilityStatus,
                mentalStatus,
                publicClueStatus
            );

            el.playerGrid.appendChild(card);

            const option = P.makeElement(
                "option",
                "",
                `${player.name}｜${player.role}${player.escaped ? "｜已逃離" : ""}`
            );

            option.value = String(index);
            option.disabled = player.escaped === true;

            el.activePlayer.appendChild(option);
        });
    };


    /* ---------- 階段畫面 ---------- */

    P.renderEnding = function () {
        const gameData = P.gameData;
        const el = P.el;

        if (!gameData || !el.endingPanel) return;

        const endings = {
            escape: {
                title: "成功逃離",
                description: "全體玩家已在期限內完成正式逃離，成功離開村莊。"
            },
            truth: {
                title: "揭開真相",
                description: "全體玩家成功逃離，並取得 CLUE-11 與 CLUE-12，揭開了村莊真相。"
            },
            failed: {
                title: "未能逃離",
                description: "第六回合結束時仍有玩家未完成正式逃離，全隊未能在期限內離開村莊。"
            }
        };

        const ending = endings[gameData.endingType];
        el.endingPanel.hidden = !ending;

        if (ending) {
            el.endingTitle.textContent = ending.title;
            el.endingDescription.textContent = ending.description;
        }
    };

    P.renderPhase = function () {
        const gameData = P.gameData;
        const el = P.el;

        if (!gameData) return;

        if (el.undoLastAction) {
            const hasHistory = Array.isArray(gameData.history) &&
                gameData.history.length > 0;
            const actionPending = Boolean(
                P.pendingAction || gameData.pendingMentalPlayerId
            );
            const gameEnded = P.isGameEnded();

            el.undoLastAction.disabled =
                !hasHistory || actionPending || gameEnded;
            el.undoLastAction.title = gameEnded
                ? "遊戲結束後不能復原。"
                : actionPending
                    ? "請先完成目前的待處理操作。"
                    : hasHistory
                        ? "復原上一個已存檔的操作。"
                        : "目前沒有可復原的操作。";
        }

        const phase = P.PHASES.find(
            item => item.id === gameData.currentPhase
        );

        if (P.isGameEnded()) {
            const endingNames = {
                escape: "成功逃離",
                truth: "揭開真相",
                failed: "未能逃離"
            };

            el.mainStatus.textContent =
                `遊戲已結束｜${endingNames[gameData.endingType] || "結局"}`;
            el.roundNumber.textContent = gameData.currentRound;
            el.currentRoundBadge.textContent =
                `第 ${gameData.currentRound} 回合｜遊戲結束`;
            el.actionArea.hidden = true;
            el.previousPhase.disabled = true;
            el.nextPhase.disabled = true;
            el.previousRound.disabled = true;

            el.roundPanel
                .querySelectorAll("button, select, input")
                .forEach(control => {
                    control.disabled = true;
                });

            ["eventCardPicker", "mentalCardPicker"].forEach(id => {
                const picker = P.$(id);
                if (picker) picker.hidden = true;
            });

            P.renderEnding();
            return;
        }

        // 結束狀態曾停用這些常駐控制；新局或 ongoing 存檔恢復時重設。
        el.roundPanel
            .querySelectorAll(".game-action")
            .forEach(button => {
                button.disabled = false;
            });
        el.activePlayer.disabled = false;

        if (!phase) return;

        // 舊式懷錶額外討論中：暫時顯示專用討論畫面
        if (gameData.extraDiscussion) {
            el.mainStatus.textContent =
                `第 ${gameData.currentRound} 回合｜額外討論階段`;

            el.eventTitle.textContent = "舊式懷錶｜額外規則討論";

            el.eventDescription.textContent =
                "全隊可以額外進行一次規則討論，請利用這段時間分享線索及討論接下來的行動。";

            el.hostHintText.textContent =
                "舊式懷錶已啟動，全隊正在進行額外討論。";

            el.hostHintText.style.color = "#c9a66b";

            // 暫時隱藏玩家行動區，避免討論期間操作
            el.actionArea.hidden = true;
            el.previousPhase.disabled = true;
            el.nextPhase.disabled = true;

            // 隱藏事件卡選擇介面
            const eventPicker = P.$("eventCardPicker");

            if (eventPicker) {
                eventPicker.hidden = true;
            }

            P.hideDiscussionTimer?.();

            // 顯示額外討論倒數
            P.renderExtraDiscussion(el.hostHint);

            return;
        }

        el.mainStatus.textContent =
            `第 ${gameData.currentRound} 回合｜${phase.name}`;

        el.currentRoundBadge.textContent =
            `第 ${gameData.currentRound} 回合`;

        el.roundNumber.textContent =
            gameData.currentRound;

        // 一般討論階段固定為 2 分鐘
        const discussionHint = phase.hint;
        el.hostHintText.textContent = discussionHint;

        [...el.phaseList.querySelectorAll(".phase-item")]
            .forEach(item => {
                item.classList.toggle(
                    "active",
                    item.dataset.phase === gameData.currentPhase
                );
            });

        el.actionArea.hidden =
            phase.id !== "action";

        el.previousPhase.disabled =
            gameData.currentPhase === "event";

        el.nextPhase.textContent =
            phase.id === "settlement"
                ? "結束本回合"
                : "下一階段";

        // 檢查是否有玩家尚未行動
        const unfinishedPlayers = gameData.players.filter(
            player => !P.playerHasActed(player)
        );

        const mentalPending = Boolean(
            gameData.pendingMentalPlayerId
        );

        const actionBlocked =
            mentalPending ||
            (
                phase.id === "action" &&
                (
                    unfinishedPlayers.length > 0 ||
                    P.pendingAction
                )
            );

        el.nextPhase.disabled = actionBlocked;

        // 提示跟隨目前選擇的玩家
        if (phase.id === "action" && actionBlocked) {
            const player = P.getActivePlayer();

            if (P.pendingAction) {
                el.hostHintText.textContent =
                    `${player?.name || "目前玩家"} 尚未完成行動，請完成卡牌選擇及確認。`;
            } else if (player && !P.playerHasActed(player)) {
                el.hostHintText.textContent =
                    `${player.name} 尚未行動，請完成本回合行動。`;
            } else {
                el.hostHintText.textContent =
                    "請選擇尚未行動的玩家。";
            }

            el.hostHintText.style.color = "#e05252";
        } else {
            el.hostHintText.textContent = discussionHint;
            el.hostHintText.style.color = "";
        }

        el.previousRound.disabled =
            gameData.currentRound <= 1;


        /* ---------- 事件階段 ---------- */

        if (phase.id === "event") {
            const eventResult = P.$("eventCardResult");

            if (eventResult) {
                eventResult.hidden = false;
            }

            el.eventTitle.textContent = "事件卡抽取";

            el.eventDescription.textContent =
                "請從實體事件卡堆抽取一張卡，再在下方選擇相同卡牌。";

            const eventPicker = P.$("eventCardPicker");

            if (eventPicker) {
                eventPicker.hidden = false;
            }

            P.renderEventPicker();
        }


        /* ---------- 討論階段 ---------- */

        if (phase.id === "discussion") {
            const eventResult = P.$("eventCardResult");

            if (eventResult) {
                eventResult.hidden = true;
            }

            el.eventTitle.textContent = "玩家討論時間";

            el.eventDescription.textContent =
                "請讓玩家討論線索、規則及接下來的行動。討論時間為 2 分鐘。";

            el.hostHintText.textContent =
                el.eventDescription.textContent;

            el.hostHintText.style.color = "";

            const eventPicker = P.$("eventCardPicker");

            if (eventPicker) {
                eventPicker.hidden = true;
            }

            // 一般討論階段不使用舊式懷錶的額外計時器
            P.hideExtraDiscussion?.();
        }


        /* ---------- 行動階段 ---------- */

        if (phase.id === "action") {
            const eventResult = P.$("eventCardResult");

            if (eventResult) {
                eventResult.hidden = true;
            }

            el.eventTitle.textContent = "玩家行動階段";

            el.eventDescription.textContent =
                "每位玩家依序選擇一項行動。完成後系統會自動切換下一位玩家。";

            const eventPicker = P.$("eventCardPicker");

            if (eventPicker) {
                eventPicker.innerHTML = "";
            }

            const firstUnacted = gameData.players.findIndex(
                player => !P.playerHasActed(player)
            );

            const savedEvent06PlayerId = gameData.eventResolution?.eventId === "EVENT-06"
                ? gameData.eventResolution.choices?.event06SelectedPlayerId
                : null;
            const savedEvent09PlayerId = gameData.eventResolution?.eventId === "EVENT-09"
                ? gameData.eventResolution.choices?.event09SelectedPlayerId
                : null;
            const savedEvent06PlayerIndex = savedEvent06PlayerId == null
                ? -1
                : gameData.players.findIndex(player => Number(player.id) === Number(savedEvent06PlayerId));

            if (savedEvent06PlayerId != null) {
                if (savedEvent06PlayerIndex < 0) {
                    el.activePlayer.value = "";
                    el.activePlayer.disabled = true;
                    P.showInlineMessage("EVENT-06 原先選擇的玩家已不存在，請主持人明確重新選擇。", "error");
                } else {
                    el.activePlayer.value = String(savedEvent06PlayerIndex);
                    const savedPlayer = gameData.players[savedEvent06PlayerIndex];
                    const savedChoice = gameData.eventResolution.choices?.[`EVENT-06:${savedPlayer.id}`];
                    const savedCardStillEligible = !savedChoice?.cardId ||
                        P.EFFECTS.getEvent06CandidateClues().some(card => card.id === savedChoice.cardId);
                    if (savedPlayer.previousRoundLocation !== "山徑" || !savedCardStillEligible) {
                        P.showInlineMessage("EVENT-06 原先選擇的玩家或線索卡已不符合條件；請主持人確認並重新選擇，不會自動替換。", "error");
                    }
                }
            } else if (savedEvent09PlayerId != null) {
                const savedEvent09PlayerIndex = gameData.players.findIndex(
                    player => Number(player.id) === Number(savedEvent09PlayerId)
                );
                const savedEvent09Player = gameData.players[savedEvent09PlayerIndex];
                const eligibleLocation = ["老屋", "舊檔案室"].includes(savedEvent09Player?.location);
                const stillUnacted = savedEvent09Player && !P.playerHasActed(savedEvent09Player);

                if (savedEvent09PlayerIndex >= 0 && eligibleLocation && stillUnacted && !savedEvent09Player.escaped) {
                    el.activePlayer.value = String(savedEvent09PlayerIndex);
                } else if (firstUnacted !== -1) {
                    el.activePlayer.value = String(firstUnacted);
                    P.showInlineMessage(
                        "EVENT-09 原選擇的玩家已不符合探索條件，請重新選擇玩家。",
                        "error"
                    );
                }
            } else if (firstUnacted !== -1) {
                el.activePlayer.value = String(firstUnacted);
            }

            if (el.activePlayer.value !== "" && gameData.players[Number(el.activePlayer.value)]) {
                const currentPlayer = P.getActivePlayer();

                P.renderEventActionOptions(currentPlayer);
                P.renderCompanionAbilityOptions(currentPlayer);
            }
        }


        /* ---------- 結算階段 ---------- */

        if (phase.id === "settlement") {
            el.eventTitle.textContent = "回合結算";

            el.eventDescription.textContent =
                "請確認所有玩家行動、事件效果及精神值變化。確認完成後即可結束本回合。";

            const eventPicker = P.$("eventCardPicker");

            if (eventPicker) {
                eventPicker.innerHTML = "";
            }
        }
    };


    /* ---------- 全畫面更新 ---------- */

    P.renderAll = function () {
        if (!P.gameData) return;

        P.renderRules();
        P.renderPlayers();

        if (typeof P.renderInventory === "function") {
            P.renderInventory();
        }

        P.renderPhase();
        P.renderLogs();
        P.renderEnding();

        // 額外討論結束時移除計時器
        if (
            !P.gameData.extraDiscussion &&
            typeof P.hideExtraDiscussion === "function"
        ) {
            P.hideExtraDiscussion();
        }
    };

})();

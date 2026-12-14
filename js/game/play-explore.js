/* ==========================================
   NIGHT ROAD｜探索系統
   檔案：play-explore.js

   負責功能：
   1. 選擇探索地點
   2. 選擇實體抽到的卡牌
   3. 引路人｜尋找方向
   4. 探路者｜深入搜尋
   5. EVENT-01 老屋調查
   6. 確認探索結果及執行卡牌效果
========================================== */

(() => {
    const P = window.NIGHTROAD_PLAY;

    if (!P) {
        console.error("NIGHTROAD_PLAY 尚未載入。");
        return;
    }
    /* ==========================================
    EVENT-08｜午夜鐘聲判斷
    ========================================== */

    function getCurrentEventId() {
        return typeof P.gameData?.currentEvent === "string"
            ? P.gameData.currentEvent
            : P.gameData?.currentEvent?.id;
    }

    function isRule06Verified() {
        const rules = P.gameData?.hiddenRules;

        if (!Array.isArray(rules)) {
            return false;
        }

        const rule06 = rules.find(rule => rule.id === "RULE-06");

        return rule06?.verified === true;
    }
    /* ==========================================
    EVENT-06｜遠方微弱燈火
    ========================================== */

    function isEvent06() {
        return getCurrentEventId() === "EVENT-06";
    }

    function isEvent06BonusEligible(player) {
        if (!player || !P.gameData || !isEvent06()) {
            return false;
        }

        return (
            player.previousRoundLocation === "山徑" &&
            player.previousRoundLocationRound ===
                P.gameData.currentRound - 1
        );
    }

    /* ==========================================
    MIND-03｜確認地點是否有隊友
    ========================================== */

    P.hasTeammateAtLocation = function (player, location) {
        if (!player || !location || !P.gameData) {
            return false;
        }

        return P.gameData.players.some(otherPlayer =>
            otherPlayer.id !== player.id &&
            otherPlayer.location === location
        );
    };
    /* ==========================================
       探索卡牌選擇介面
    ========================================== */

    P.renderExplorePicker = function (player) {
        const isEvent01Investigation =
            P.pendingAction?.type === "event01-investigate";

        const container = P.$("exploreCardPicker");

        if (!container) return;

        container.hidden = false;
        container.innerHTML = "";

        const wrapper = P.makeElement(
            "div",
            "card-picker"
        );

        const title = P.makeElement(
            "h3",
            "",
            "探索結果"
        );

        const guide = P.makeElement(
            "p",
            "",
            "請選擇探索地點，再從實體牌堆抽卡，最後選擇抽到的卡牌。"
        );


        /* ---------- 探索地點 ---------- */

        const placeLabel = P.makeElement(
            "label",
            "",
            "探索地點"
        );

        const placeSelect = P.makeElement("select");

        placeSelect.className = "setup-field-select";

        let availablePlaces = isEvent01Investigation
            ? ["老屋"]
            : [
                "老屋",
                "山徑",
                "村口",
                "舊檔案室",
                "中央營地"
            ];
        // EVENT-08：RULE-06 尚未驗證時，不能探索村口
        if (
            getCurrentEventId() === "EVENT-08" &&
            !isRule06Verified()
        ) {
            availablePlaces = availablePlaces.filter(
                place => place !== "村口"
            );
        }

        // MIND-03：只能探索有隊友所在的地點
        if (
            typeof P.hasMentalEffect === "function" &&
            P.hasMentalEffect(player, "require-teammate-location")
        ) {
            availablePlaces = availablePlaces.filter(place =>
                P.hasTeammateAtLocation(player, place)
            );

            if (availablePlaces.length === 0) {
                P.showInlineMessage(
                    `${player.name} 受到「無法辨識的影子」影響，目前沒有隊友所在的地點可以探索。`
                );

                container.hidden = true;
                return;
            }
        }

        availablePlaces.forEach(place => {
            const option = P.makeElement(
                "option",
                "",
                place
            );

            option.value = place;

            placeSelect.appendChild(option);
        });


        /* ---------- 卡牌類型 ---------- */

        const categoryLabel = P.makeElement(
            "label",
            "",
            "抽到的卡牌類型"
        );

        const categorySelect = P.makeElement("select");

        categorySelect.className = "setup-field-select";

        function refreshCategoryOptions() {
            categorySelect.innerHTML = "";

            const categories = placeSelect.value === "中央營地"
                ? [
                    {
                        value: "道具卡",
                        label: "道具卡"
                    }
                ]
                : [
                    {
                        value: "線索卡",
                        label: "線索卡"
                    }
                ];

            categories.forEach(item => {
                const option = P.makeElement(
                    "option",
                    "",
                    item.label
                );

                option.value = item.value;

                categorySelect.appendChild(option);
            });
        }

        refreshCategoryOptions();


        /* ---------- 卡牌選擇 ---------- */

        const cardSelect = P.makeElement("select");

        cardSelect.className = "setup-field-select";


        /* ---------- EVENT-06 額外線索卡 ---------- */

        const event06BonusLabel = P.makeElement(
            "label",
            "",
            "EVENT-06｜額外抽取的線索卡"
        );

        const event06BonusSelect = P.makeElement("select");
        event06BonusSelect.className = "setup-field-select";

        event06BonusLabel.hidden = true;
        event06BonusSelect.hidden = true;


        function refreshEvent06BonusCards() {
            event06BonusSelect.innerHTML = "";

            const placeholder = P.makeElement(
                "option",
                "",
                "請選擇額外抽到的線索卡"
            );

            placeholder.value = "";
            event06BonusSelect.appendChild(placeholder);

            if (!isEvent06BonusEligible(player)) {
                event06BonusLabel.hidden = true;
                event06BonusSelect.hidden = true;
                return;
            }

            event06BonusLabel.hidden = false;
            event06BonusSelect.hidden = false;

            // 不限制原始放置地點，只檢查是否尚未被取得
            const availableClues =
                P.SELECTOR.getAvailableCards("線索卡");

            availableClues.forEach(card => {
                // 避免與一般探索取得的卡牌重複
                if (card.id === cardSelect.value) return;

                const option = P.makeElement(
                    "option",
                    "",
                    `${card.id}｜${card.name}`
                );

                option.value = card.id;
                event06BonusSelect.appendChild(option);
            });

            if (event06BonusSelect.options.length === 1) {
                event06BonusSelect.innerHTML = "";

                const emptyOption = P.makeElement(
                    "option",
                    "",
                    "目前沒有可供額外抽取的其他線索卡"
                );

                emptyOption.value = "";
                event06BonusSelect.appendChild(emptyOption);
            }
        }

        /* ---------- 角色能力 ---------- */

        const abilityArea = P.makeElement(
            "div",
            "ability-area"
        );

        if (isEvent01Investigation || isEvent06()) {
            abilityArea.hidden = true;
        }

        const abilityTitle = P.makeElement(
            "h4",
            "",
            "角色能力"
        );

        const abilityHint = P.makeElement(
            "p",
            "",
            "符合角色能力條件時，可以選擇是否發動能力。"
        );

        const abilitySelect = P.makeElement("select");

        abilitySelect.className = "setup-field-select";

        const normalOption = P.makeElement(
            "option",
            "",
            "不使用角色能力"
        );

        normalOption.value = "none";

        abilitySelect.appendChild(normalOption);

        const ability = player.specialAbility || {
            used: false
        };


        // 引路人｜尋找方向
        if (
            !isEvent01Investigation &&
            !isEvent06() &&
            !ability.used &&
            player.role === "引路人"
        ) {
            const option = P.makeElement(
                "option",
                "",
                "使用尋找方向（兩張選一張）"
            );

            option.value = "guide";

            abilitySelect.appendChild(option);
        }


        // 探路者｜深入搜尋
        if (
            !isEvent01Investigation &&
            !isEvent06() &&
            !ability.used &&
            player.role === "探路者"
        ) {
            const option = P.makeElement(
                "option",
                "",
                "使用深入搜尋（額外取得一張）"
            );

            option.value = "pathfinder";

            abilitySelect.appendChild(option);
        }


        /* ---------- 第二張實體卡牌 ---------- */

        const extraCardLabel = P.makeElement(
            "label",
            "",
            "額外抽取的卡牌編號"
        );

        const extraCardSelect = P.makeElement("select");

        extraCardSelect.className = "setup-field-select";

        const extraPlaceholder = P.makeElement(
            "option",
            "",
            "請選擇額外抽到的卡牌"
        );

        extraPlaceholder.value = "";

        extraCardSelect.appendChild(extraPlaceholder);


        /* ---------- 引路人選擇取得的卡牌 ---------- */

        const guideChoiceLabel = P.makeElement(
            "label",
            "",
            "選擇要取得的卡牌"
        );

        const guideChoice = P.makeElement("select");

        guideChoice.className = "setup-field-select";

        [
            {
                value: "first",
                label: "取得第一張卡牌"
            },
            {
                value: "second",
                label: "取得第二張卡牌"
            }
        ].forEach(item => {
            const option = P.makeElement(
                "option",
                "",
                item.label
            );

            option.value = item.value;

            guideChoice.appendChild(option);
        });


        extraCardLabel.hidden = true;
        extraCardSelect.hidden = true;
        guideChoiceLabel.hidden = true;
        guideChoice.hidden = true;


        /* ---------- 角色能力選擇變更 ---------- */

        abilitySelect.addEventListener("change", () => {
            const mode = abilitySelect.value;

            const enabled = mode !== "none";

            extraCardLabel.hidden = !enabled;
            extraCardSelect.hidden = !enabled;

            const isGuide = mode === "guide";

            guideChoiceLabel.hidden = !isGuide;
            guideChoice.hidden = !isGuide;

            if (enabled) {
                P.SELECTOR.renderSelect(
                    extraCardSelect,
                    categorySelect.value
                );
            } else {
                extraCardSelect.value = "";
            }
        });


        abilityArea.append(
            abilityTitle,
            abilityHint,
            abilitySelect,
            extraCardLabel,
            extraCardSelect,
            guideChoiceLabel,
            guideChoice
        );


        /* ---------- 卡牌詳細資訊 ---------- */

        const detail = P.makeElement(
            "div",
            "selected-card-detail"
        );


        /* ---------- 確認與取消按鈕 ---------- */

        const confirmButton = P.makeElement(
            "button",
            "primary-btn",
            "確認探索結果"
        );

        confirmButton.type = "button";
        confirmButton.disabled = true;

        const cancelButton = P.makeElement(
            "button",
            "game-action",
            "取消調查"
        );

        cancelButton.type = "button";
        cancelButton.hidden = !isEvent01Investigation;


        /* ---------- EVENT-01 取消調查 ---------- */

        cancelButton.addEventListener("click", () => {
            P.currentExplorationLocation = null;

            P.cancelEvent01Investigation();
        });


        /* ==========================================
           更新卡牌列表
        ========================================== */

        function refreshCards() {
            detail.innerHTML = "";

            const category = categorySelect.value;

            P.SELECTOR.renderSelect(
            cardSelect,
            category
        );

        // 一般探索維持原本選卡方式
        const usedList = category === "線索卡"
            ? P.gameData.usedClues
            : P.gameData.usedItems;

        Array.from(cardSelect.options).forEach(option => {
            if (usedList.includes(option.value)) {
                option.remove();
            }
        });

        confirmButton.disabled = true;
        }


        /* ==========================================
           顯示選擇的卡牌
        ========================================== */

        function showSelectedCard() {
            const card = P.SELECTOR.getCard(
                cardSelect.value
            );

            detail.innerHTML = "";

            confirmButton.disabled =
                !card ||
                (
                    isEvent06BonusEligible(player) &&
                    !event06BonusSelect.value
                );

            if (card) {
                P.SELECTOR.renderCardDetail(
                    card,
                    detail
                );
            }
        }


        /* ---------- 地點變更 ---------- */

        placeSelect.addEventListener("change", () => {
            P.currentExplorationLocation = placeSelect.value;

            refreshCategoryOptions();
            refreshCards();

            refreshEvent06BonusCards();
            showSelectedCard();
        });


        /* ---------- 卡牌類型變更 ---------- */

        categorySelect.addEventListener("change", () => {
            refreshCards();

            if (abilitySelect.value !== "none") {
                P.SELECTOR.renderSelect(
                    extraCardSelect,
                    categorySelect.value
                );
            }

            refreshEvent06BonusCards();
            showSelectedCard();
        });


        /* ---------- 卡牌編號變更 ---------- */

        cardSelect.addEventListener("change", () => {
            refreshEvent06BonusCards();
            showSelectedCard();
        });

        function refreshEvent06ConfirmButton() {
            const card = P.SELECTOR.getCard(cardSelect.value);

            confirmButton.disabled =
                !card ||
                (
                    isEvent06BonusEligible(player) &&
                    !event06BonusSelect.value
                );
        }

        event06BonusSelect.addEventListener(
            "change",
            refreshEvent06ConfirmButton
        );




        // 初始化卡牌列表
        refreshCards();
        refreshEvent06BonusCards();

        P.currentExplorationLocation = placeSelect.value;

        showSelectedCard();


        /* ==========================================
           確認探索結果
        ========================================== */

        confirmButton.addEventListener("click", () => {
            const card = P.SELECTOR.getCard(
                cardSelect.value
            );

            if (!card) {
                P.showInlineMessage(
                    "請選擇實際抽到的卡牌。"
                );

                return;
            }

            P.confirmExploreCard(
                player,
                placeSelect.value,
                card,
                {
                    abilityMode: abilitySelect.value,

                    extraCard: P.SELECTOR.getCard(
                        extraCardSelect.value
                    ),

                    guideChoice: guideChoice.value,

                    event06BonusCard: P.SELECTOR.getCard(
                        event06BonusSelect.value
                    )

                }
            );
        });


        /* ---------- 加入畫面 ---------- */

        wrapper.append(
            title,
            guide,
            placeLabel,
            placeSelect,
            categoryLabel,
            cardSelect,
            event06BonusLabel,
            event06BonusSelect,
            abilityArea,
            detail,
            confirmButton,
            cancelButton
        );

        container.appendChild(wrapper);
    };


    /* ==========================================
       確認探索卡牌
    ========================================== */

    P.confirmExploreCard = function (
        player,
        place,
        card,
        options = {}
    ) {
        if (!P.gameData || !player || !card) {
            return;
        }

        const abilityMode = options.abilityMode || "none";

        const extraCard = options.extraCard || null;

        const event06BonusCard =
            options.event06BonusCard || null;

        const guideChoice = options.guideChoice || "first";

        /* ==========================================
        MIND-03｜隊友陪同探索限制
        ========================================== */

        const latestPlayer = P.STATE.getPlayer(player.id);

        if (!latestPlayer) {
            P.showInlineMessage("找不到玩家資料。");
            return;
        }

        // MIND-03：探索地點必須至少有一名隊友
        if (
            typeof P.hasMentalEffect === "function" &&
            P.hasMentalEffect(latestPlayer, "require-teammate-location")
        ) {
            if (!P.hasTeammateAtLocation(latestPlayer, place)) {
                P.showInlineMessage(
                    "受到「無法辨識的影子」影響，必須前往至少有一名隊友所在的地點才能探索。"
                );

                return;
            }
        }
        /* ==========================================
           檢查角色能力模式
        ========================================== */

        if (
            !["none", "guide", "pathfinder"].includes(
                abilityMode
            )
        ) {
            P.showInlineMessage(
                "角色能力選擇不正確。"
            );

            return;
        }


        /* ==========================================
           EVENT-01 調查限制
        ========================================== */

        const isEvent01Investigation =
            P.pendingAction?.type === "event01-investigate";

        if (isEvent01Investigation) {
            if (place !== "老屋") {
                P.showInlineMessage(
                    "三次敲門事件只能在老屋取得卡牌。"
                );

                return;
            }

            if (card.category !== "線索卡") {
                P.showInlineMessage(
                    "三次敲門事件只能取得老屋的線索卡。"
                );

                return;
            }

            if (
                abilityMode !== "none" ||
                extraCard
            ) {
                P.showInlineMessage(
                    "三次敲門事件不能使用角色探索能力。"
                );

                return;
            }
        }


        /* ==========================================
           確認角色能力是否合法
        ========================================== */

        if (
            abilityMode === "guide" &&
            player.role !== "引路人"
        ) {
            P.showInlineMessage(
                "只有引路人可以使用尋找方向。"
            );

            return;
        }

        if (
            abilityMode === "pathfinder" &&
            player.role !== "探路者"
        ) {
            P.showInlineMessage(
                "只有探路者可以使用深入搜尋。"
            );

            return;
        }


        // 每場遊戲限使用一次
        if (
            abilityMode !== "none" &&
            player.specialAbility?.used
        ) {
            P.showInlineMessage(
                "這名玩家已經使用過角色能力。"
            );

            return;
        }
        /* ==========================================
        EVENT-06｜遠方微弱燈火
        ========================================== */

        if (isEvent06()) {
            const eligible = isEvent06BonusEligible(player);

            if (eligible && !event06BonusCard) {
                P.showInlineMessage(
                    "這名玩家符合 EVENT-06 額外抽卡資格，請登記額外抽到的線索卡。"
                );
                return;
            }


            if (!eligible && event06BonusCard) {
                P.showInlineMessage(
                    "這名玩家不符合 EVENT-06 額外抽卡資格。"
                );
                return;
            }

            if (
                event06BonusCard &&
                event06BonusCard.category !== "線索卡"
            ) {
                P.showInlineMessage(
                    "EVENT-06 額外取得的卡牌必須是線索卡。"
                );
                return;
            }

        }
        /* ==========================================
        EVENT-08｜午夜鐘聲
        ========================================== */

        if (
            getCurrentEventId() === "EVENT-08" &&
            place === "村口" &&
            !isRule06Verified()
        ) {
            P.showInlineMessage(
                "目前發生「午夜鐘聲」事件，RULE-06 尚未驗證，本回合不能探索村口。"
            );

            return;
        }
        
        /* ==========================================
           EVENT-04｜重複路口
        ========================================== */

        const currentEventId =
            typeof P.gameData.currentEvent === "string"
                ? P.gameData.currentEvent
                : P.gameData.currentEvent?.id;

        if (
            currentEventId === "EVENT-04" &&
            place === "山徑"
        ) {
            const protection =
                P.gameData.protections?.[player.id];

            const hasRedLineProtection =
                protection &&
                protection.type === "exploration" &&
                protection.location === "山徑" &&
                protection.round === P.gameData.currentRound;

            const hasSignpostClue =
                Array.isArray(player.clues) &&
                player.clues.includes("CLUE-08");

            if (
                !hasRedLineProtection &&
                !hasSignpostClue
            ) {
                P.showInlineMessage(
                    "目前發生「重複路口」事件，必須使用紅線或持有破碎的路標，才能在山徑取得卡牌。"
                );

                return;
            }
        }


        /* ==========================================
           地點卡牌限制
        ========================================== */

        const cardsForLocationCheck = [card];

        if (
            abilityMode !== "none" &&
            extraCard
        ) {
            cardsForLocationCheck.push(extraCard);
        }


        // 中央營地只能取得道具卡
        if (
            place === "中央營地" &&
            cardsForLocationCheck.some(
                item => item.category !== "道具卡"
            )
        ) {
            P.showInlineMessage(
                "中央營地只能取得道具卡，請重新選擇卡牌。"
            );

            return;
        }


        // 其他地點只能取得線索卡
        if (
            place !== "中央營地" &&
            cardsForLocationCheck.some(
                item => item.category !== "線索卡"
            )
        ) {
            P.showInlineMessage(
                "中央營地以外的地點只能取得線索卡，請重新選擇卡牌。"
            );

            return;
        }


        /* ==========================================
           確認卡牌類型
        ========================================== */

        if (
            !["線索卡", "道具卡"].includes(card.category)
        ) {
            P.showInlineMessage(
                "這不是可用於探索的卡牌。"
            );

            return;
        }


        // 角色能力需要第二張卡
        if (
            abilityMode !== "none" &&
            !extraCard
        ) {
            P.showInlineMessage(
                "請先登記第二張實體抽到的卡牌。"
            );

            return;
        }


        // 確認第二張卡牌類型
        if (
            extraCard &&
            !["線索卡", "道具卡"].includes(
                extraCard.category
            )
        ) {
            P.showInlineMessage(
                "第二張卡不是可用於探索的卡牌。"
            );

            return;
        }


        // 兩張卡牌必須來自相同類型的牌堆
        if (
            abilityMode !== "none" &&
            extraCard &&
            extraCard.category !== card.category
        ) {
            P.showInlineMessage(
                "兩張卡牌必須從相同類型的牌堆抽取。"
            );

            return;
        }


        /* ==========================================
           取得已使用卡牌清單
        ========================================== */

        const getUsedList = candidate => {
            return candidate.category === "線索卡"
                ? P.gameData.usedClues
                : P.gameData.usedItems;
        };


        /* ==========================================
           確認卡牌是否已經取得
        ========================================== */

        const cardsToCheck = [card];

        if (abilityMode !== "none") {
            cardsToCheck.push(extraCard);
        }

        if (event06BonusCard) {
            cardsToCheck.push(event06BonusCard);
        }

        const uniqueIds = new Set();

        for (const candidate of cardsToCheck) {
            if (!candidate) continue;

            if (uniqueIds.has(candidate.id)) {
                P.showInlineMessage(
                    "兩張卡牌不能選擇相同編號。"
                );

                return;
            }

            uniqueIds.add(candidate.id);

            if (
                getUsedList(candidate).includes(
                    candidate.id
                )
            ) {
                P.showInlineMessage(
                    `${candidate.name} 已經被取得，請選擇其他卡牌。`
                );

                return;
            }

            if (!candidate.confirmed) {
                P.showInlineMessage(
                    `${candidate.name} 的卡牌效果尚未建檔，暫時無法執行。`
                );

                return;
            }
        }


        /* ==========================================
        決定實際取得的卡牌
        ========================================== */

        // 一般探索：取得第一張卡
        let acquiredCards = [card];

        if (abilityMode === "guide") {
            // 引路人：兩張選一張
            acquiredCards = [
                guideChoice === "second"
                    ? extraCard
                    : card
            ];
        }

        if (abilityMode === "pathfinder") {
            // 探路者：正常取得一張，再額外取得一張
            acquiredCards = [
                card,
                extraCard
            ];
        }

        // EVENT-06：符合資格時，再額外取得一張線索卡
        if (event06BonusCard) {
            acquiredCards.push(event06BonusCard);
        }




        /* ==========================================
           開始交易式探索
           先備份，再建立一次快照
        ========================================== */

        const stateBeforeExplore = JSON.parse(
            JSON.stringify(P.STATE.get())
        );

        const rollbackExplore = message => {
            const restored = P.STATE.set(
                stateBeforeExplore
            );

            if (!restored) {
                console.error(
                    "探索失敗，且無法還原原本的遊戲狀態。"
                );

                P.showInlineMessage(
                    "探索失敗，遊戲資料還原也失敗，請重新載入遊戲。"
                );

                return;
            }

            P.gameData = P.STATE.get();

            P.currentExplorationLocation = null;

            P.showInlineMessage(message);
        };


        // 整次探索只建立一筆操作前快照
        if (!P.HISTORY.snapshot()) {
            P.showInlineMessage(
                "無法建立探索前的遊戲紀錄，請稍後再試。"
            );

            return;
        }


        /* ==========================================
           記錄探索地點
        ========================================== */

        P.currentExplorationLocation = null;

        player.location = place;


        /* ==========================================
           執行取得卡牌效果
        ========================================== */

        const effectMessages = [];

        for (const acquiredCard of acquiredCards) {
            // 所有取得的卡牌都記錄在本次探索地點
            const actualCardLocation = place;

            const effectResult = P.EFFECTS.apply(
                acquiredCard.id,
                player.id,
                {
                    location: actualCardLocation,
                    round: P.gameData.currentRound,
                    skipSnapshot: true
                }
            );

            if (
                !effectResult ||
                !effectResult.success
            ) {
                rollbackExplore(
                    effectResult?.message ||
                    "卡牌效果執行失敗，已取消整次探索。"
                );

                return;
            }

            effectMessages.push(
                `${acquiredCard.name}：${effectResult.message}`
            );
        }


        /* ==========================================
           EVENT-03 每次探索只結算一次
        ========================================== */

        const eventResult = P.EFFECTS.resolveEvent03(
            player.id,
            "explore",
            {
                skipSnapshot: true
            }
        );

        if (
            !eventResult ||
            !eventResult.success
        ) {
            rollbackExplore(
                eventResult?.message ||
                "事件效果結算失敗，已取消整次探索。"
            );

            return;
        }

        /* ==========================================
        精神值扣除
        一般探索：固定扣除 1 點
        EVENT-01：總共扣除 1 點，可使用守護者能力
        ========================================== */

        let explorationSanityResult;

        if (isEvent01Investigation) {
            // EVENT-01：開門調查成功後，總共只扣 1 點
            explorationSanityResult =
                P.EFFECTS.applyEventSanityLoss(
                    player.id,
                    1,
                    "EVENT-01",
                    "三次敲門：調查開門",
                    {
                        skipSnapshot: true
                    }
                );
        } else {
            // 一般探索：固定扣除 1 點
            explorationSanityResult =
                P.EFFECTS.changeSanity(
                    player.id,
                    -1
                );
        }

        if (
            !explorationSanityResult ||
            !explorationSanityResult.success
        ) {
            rollbackExplore(
                explorationSanityResult?.message ||
                "探索精神值扣除失敗，已取消整次探索。"
            );

            return;
        }

         /* ==========================================
           重新取得最新遊戲狀態
        ========================================== */

        P.gameData = P.STATE.get();

        const currentPlayer = P.STATE.getPlayer(
            player.id
        );

        if (!currentPlayer) {
            rollbackExplore(
                "找不到玩家資料，已取消整次探索。"
            );

            return;
        }

        currentPlayer.location = place;


        /* ==========================================
           記錄已取得卡牌
        ========================================== */

        acquiredCards.forEach(acquiredCard => {
            const usedList =
                acquiredCard.category === "線索卡"
                    ? P.gameData.usedClues
                    : P.gameData.usedItems;

            if (!usedList.includes(acquiredCard.id)) {
                usedList.push(acquiredCard.id);
            }

            // 記錄線索卡實際取得的地點
            if (acquiredCard.category === "線索卡") {
                if (!P.gameData.clueAcquisitionLocations) {
                    P.gameData.clueAcquisitionLocations = {};
                }

                P.gameData.clueAcquisitionLocations[acquiredCard.id] = place;
            }
        });

        /* ==========================================
           使用角色能力
        ========================================== */

        if (abilityMode !== "none") {
            if (!currentPlayer.specialAbility) {
                currentPlayer.specialAbility = {
                    used: false
                };
            }

            currentPlayer.specialAbility.used = true;

            const abilityName =
                abilityMode === "guide"
                    ? "尋找方向"
                    : "深入搜尋";

            currentPlayer.actions.push({
                round: P.gameData.currentRound,

                action: "角色能力",

                ability: abilityName,

                cards: cardsToCheck.map(
                    item => item.id
                ),

                acquiredCards: acquiredCards.map(
                    item => item.id
                )
            });

            P.addLog(
                `${currentPlayer.name} 使用角色能力「${abilityName}」。`
            );
        }


        /* ==========================================
           記錄玩家行動
        ========================================== */

        if (isEvent01Investigation) {
            currentPlayer.actions.push({
                round: P.gameData.currentRound,

                action: "事件行動",

                eventId: "EVENT-01",

                choice: "investigate",

                place: "老屋",

                cardIds: acquiredCards.map(
                    item => item.id
                ),

                effect: effectMessages.join("；")
            });

            P.addLog(
                `${currentPlayer.name} 調查三次敲門事件，在老屋取得線索卡。`
            );
        } else {
            currentPlayer.actions.push({
                round: P.gameData.currentRound,

                action: "探索",

                place,

                cardIds: acquiredCards.map(
                    item => item.id
                ),

                effect: effectMessages.join("；")
            });
        }


        /* ==========================================
           儲存探索結果
        ========================================== */

        if (!P.save()) {
            rollbackExplore(
                "探索結果儲存失敗，已取消整次探索，請重新操作。"
            );

            return;
        }


        /* ==========================================
           更新探索結果區
        ========================================== */

        const detail = P.$("exploreCardResult");

        if (detail) {
            detail.innerHTML = "";

            detail.hidden = true;
        }


        /* ==========================================
           記錄取得卡牌
        ========================================== */

        acquiredCards.forEach(acquiredCard => {
            const isBonusCard =
                acquiredCard.id === event06BonusCard?.id;

            if (isBonusCard) {
                P.addLog(
                    `${currentPlayer.name} 觸發 EVENT-06 額外抽卡，在${place}取得線索卡：${acquiredCard.name}。`
                );
            } else {
                P.addLog(
                    `${currentPlayer.name} 在${place}取得${acquiredCard.name}。`
                );
            }
        });


        /* ---------- 記錄卡牌效果 ---------- */

        effectMessages.forEach(message => {
            P.addLog(
                `卡牌效果：${message}`
            );
        });


        /* ---------- 記錄事件效果 ---------- */

        if (eventResult.message) {
            P.addLog(
                `事件效果：${eventResult.message}`
            );
        }


        /* ==========================================
           更新主持人提示
        ========================================== */

        P.updateHostHint(
            `探索完成，取得 ${acquiredCards.length} 張卡牌。`
        );


        // 清除本次探索地點，避免下一次使用道具時讀取舊資料
        P.currentExplorationLocation = null;


        /* ==========================================
           完成玩家行動
        ========================================== */

        P.finishPlayerAction(currentPlayer);
    };


})();
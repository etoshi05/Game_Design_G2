/* ========================================
   GAME CARD SELECTOR｜主持人選卡
======================================== */

window.NIGHTROAD_CARD_SELECTOR = (() => {

    const DATA = window.NIGHTROAD_GAME_DATA;
    const STATE = window.NIGHTROAD_STATE;

    /* ========================================
       取得可選擇的卡牌
    ======================================== */

    function getAvailableCards(category) {

        const state = STATE.get();

        if (!state) return [];

        let cards = DATA.byCategory(category);

        if (category === "事件卡") {

            cards = cards.filter(card =>
                !state.usedEvents.includes(card.id)
            );

        }

        if (category === "線索卡") {

            cards = cards.filter(card =>
                !state.usedClues.includes(card.id)
            );

        }

        if (category === "道具卡") {

            cards = cards.filter(card =>
                !state.usedItems.includes(card.id)
            );

        }

        if (category === "心理干擾卡") {

            const usedMentalCards =
                Array.isArray(state.usedMentalCards)
                    ? state.usedMentalCards
                    : [];

            cards = cards.filter(card =>
                !usedMentalCards.includes(card.id)
            );

        }

        return cards;

    }

    /* ========================================
       建立卡牌選單
    ======================================== */

    function renderSelect(selectElement, category) {

        if (!selectElement) return;

        selectElement.innerHTML = "";

        const placeholder = document.createElement("option");

        placeholder.value = "";
        placeholder.textContent = "請選擇實際抽到的卡牌";

        selectElement.appendChild(placeholder);

        getAvailableCards(category).forEach(card => {

            const option = document.createElement("option");

            option.value = card.id;

            option.textContent =
                `${card.id}｜${card.name}${card.confirmed ? "" : "（待確認效果）"}`;

            selectElement.appendChild(option);

        });

    }

    /* ========================================
       依照卡牌 ID 取得卡牌
    ======================================== */

    function getCard(id) {

        return DATA.find(id);

    }

    /* ========================================
       顯示卡牌詳細資訊
    ======================================== */

    function renderCardDetail(card, container) {

        if (!card || !container) return;

        container.innerHTML = "";

        const title = document.createElement("h3");
        title.textContent = card.name;

        const id = document.createElement("p");
        id.textContent = `卡牌編號：${card.id}`;

        const description = document.createElement("p");
        description.textContent = card.description;

        const status = document.createElement("p");

        status.textContent = card.confirmed
            ? "卡牌效果已確認"
            : "卡牌效果尚待確認，請依實體卡牌裁定。";

        const image = document.createElement("img");

        image.src = card.image;
        image.alt = card.name;
        image.className = "selected-game-card";

        image.onerror = () => {
            image.hidden = true;
        };

        container.append(
            image,
            title,
            id,
            description,
            status
        );

    }

    /* ========================================
       匯出功能
    ======================================== */

    return {
        getAvailableCards,
        renderSelect,
        getCard,
        renderCardDetail
    };

})();
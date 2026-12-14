/* ==========================================
   NIGHT ROAD｜共用卡牌選擇介面
   檔案：play-cards.js

   負責功能：
   1. 建立共用卡牌選擇介面
   2. 顯示卡牌詳細內容
   3. 確認主持人選擇的實體卡牌

   其他卡牌功能分別放在：
   - play-events.js
   - play-explore.js
   - play-verify.js
========================================== */

(() => {
    const P = window.NIGHTROAD_PLAY;

    if (!P) {
        console.error("NIGHTROAD_PLAY 尚未載入。");
        return;
    }


    /* ==========================================
       共用卡牌選擇介面
    ========================================== */

    P.createCardPicker = function ({
        title,
        category,
        container,
        playerId = null,
        onConfirm
    }) {
        if (!container) {
            console.error("找不到卡牌選擇容器。");
            return null;
        }

        container.innerHTML = "";

        const wrapper = P.makeElement(
            "div",
            "card-picker"
        );

        const heading = P.makeElement(
            "h3",
            "",
            title
        );

        const instruction = P.makeElement(
            "p",
            "",
            "請先從實體牌堆抽卡，再選擇與實體卡牌相同的編號。"
        );

        const select = P.makeElement("select");

        select.className = "setup-field-select";

        P.SELECTOR.renderSelect(
            select,
            category
        );

        const detail = P.makeElement(
            "div",
            "selected-card-detail"
        );

        const confirmButton = P.makeElement(
            "button",
            "primary-btn",
            "確認卡牌"
        );

        confirmButton.type = "button";
        confirmButton.disabled = true;


        /* ---------- 選擇卡牌 ---------- */

        select.addEventListener("change", () => {
            const card = P.SELECTOR.getCard(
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


        /* ---------- 確認卡牌 ---------- */

        confirmButton.addEventListener("click", () => {
            const card = P.SELECTOR.getCard(
                select.value
            );

            if (!card) {
                P.showInlineMessage(
                    "請先選擇卡牌。"
                );

                return;
            }

            if (typeof onConfirm === "function") {
                onConfirm(
                    card,
                    playerId
                );
            }
        });


        /* ---------- 加入畫面 ---------- */

        wrapper.append(
            heading,
            instruction,
            select,
            detail,
            confirmButton
        );

        container.appendChild(wrapper);

        return wrapper;
    };


})();
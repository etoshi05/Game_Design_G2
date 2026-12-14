/* ========================================
   NIGHT ROAD｜事件卡資料
   檔案：data-events.js
======================================== */

(() => {
    "use strict";

    window.NIGHTROAD_DATA_PARTS =
        window.NIGHTROAD_DATA_PARTS || {};

    const ASSET = "assets/cards";

    const eventDefinitions = [
        {
            id: "EVENT-01",
            name: "三次敲門",
            sheet: "07",
            imageNumber: "01",

            description:
                "夜深了，老屋外突然傳來三次敲門聲。\n\n" +
                "位於老屋的玩家可以選擇花費本回合的行動進行調查（開門），並取得老屋尚未被拿走的一張卡牌，同時精神值減少 1 點。\n\n" +
                "若選擇不開門，則不會受到精神值懲罰，也不會取得卡牌，但仍會消耗本回合的行動。",

            eventType: "investigate_or_open"
        },
        {
            id: "EVENT-02",
            name: "有人叫你的名字",
            sheet: "07",
            imageNumber: "02",

            description:
                "遠處傳來熟悉的聲音，似乎有人正在呼喚你。\n\n" +
                "所有玩家檢查自己是否遵守已驗證規則 01。\n" +
                "已驗證規則 01 且遵守者：不受影響。\n" +
                "未遵守者：精神值減少 1 點。\n" +
                "精神值減少後低於或等於 2 點者，符合條件時抽取心理干擾卡。",

            eventType: "check_rule_01"
        },
        {
            id: "EVENT-03",
            name: "燈光熄滅",
            sheet: "07",
            imageNumber: "03",

            description:
                "走廊的燈突然全部熄滅，四周陷入黑暗。\n\n" +
                "本回合探索時：\n" +
                "持有手電筒的玩家可以正常探索，使用後手電筒棄置。\n" +
                "沒有手電筒的玩家若進行探索，精神值減少 1 點。\n" +
                "其他行動不受影響。",

            eventType: "lights_out"
        },
        {
            id: "EVENT-04",
            name: "重複路口",
            sheet: "07",
            imageNumber: "04",

            description:
                "你們似乎又走回了相同的路口，周圍景色一模一樣。\n\n" +
                "本回合在山徑探索時，必須持有紅線或破碎的路標，才能取得探索卡牌。\n" +
                "若沒有這兩項道具，仍可移動，但無法在山徑取得卡牌。",

            eventType: "repeated_path"
        },
        {
            id: "EVENT-05",
            name: "同伴的異常舉動",
            sheet: "07",
            imageNumber: "05",

            description:
                "其中一名同伴突然停下腳步，做出了令人不解的舉動。\n\n" +
                "全隊可以選擇由一名玩家花費本回合的行動進行調查。\n" +
                "若有人調查：全隊不受懲罰。\n" +
                "若沒有人調查：隨機一名玩家精神值減少 1 點。",

            eventType: "team_investigation"
        },
        {
            id: "EVENT-06",
            name: "遠方微弱燈火",
            sheet: "07",
            imageNumber: "06",

            description:
                "山徑深處出現一道微弱的燈火，似乎在指引方向。\n\n" +
                "位於山徑的玩家可以花費本回合的行動進行探索，取得一張尚未被拿走的逃生線索卡。\n" +
                "若山徑已沒有逃生線索，則可以取得一張尚未被拿走的輔助線索。",

            eventType: "distant_light"
        },
        {
            id: "EVENT-07",
            name: "窗外的影子",
            sheet: "09",
            imageNumber: "01",

            description:
                "窗外似乎有一道影子，正靜靜地注視著屋內。\n\n" +
                "所有精神值低於或等於 2 點的玩家，各抽取一張心理干擾卡，並執行卡牌效果。",

            eventType: "low_sanity_interference"
        },
        {
            id: "EVENT-08",
            name: "鐘聲響起",
            sheet: "09",
            imageNumber: "02",

            description:
                "遠處傳來沉重的鐘聲，整座村莊彷彿安靜了下來。\n\n" +
                "本回合若規則 06 尚未驗證，玩家不能前往村口進行探索。\n" +
                "若規則 06 已驗證，則必須依照該規則的條件判斷是否能前往村口。",

            eventType: "check_rule_06"
        },
        {
            id: "EVENT-09",
            name: "散落的紙條",
            sheet: "09",
            imageNumber: "03",

            description:
                "地板上散落著幾張紙條，上面似乎記載著重要訊息。\n\n" +
                "位於老屋或舊檔案室的玩家，可以花費本回合的行動進行探索，取得一張尚未被拿走的規則證據卡。\n" +
                "若沒有剩餘規則證據卡，則可以取得一張尚未被拿走的故事線索卡。",

            eventType: "scattered_notes"
        },
        {
            id: "EVENT-10",
            name: "陌生人的指引",
            sheet: "09",
            imageNumber: "04",

            description:
                "一名陌生人出現在路口，指著其中一條路說：出口就在那裡。\n\n" +
                "已驗證規則 10 並遵守者：不受影響。\n" +
                "未遵守規則 10，且選擇跟隨陌生人指引者：精神值減少 1 點。\n" +
                "玩家可以選擇不跟隨，不會受到懲罰。",

            eventType: "check_rule_10"
        },
        {
            id: "EVENT-11",
            name: "突然的寂靜",
            sheet: "09",
            imageNumber: "05",

            description:
                "所有聲音突然消失，四周安靜得令人不安。\n\n" +
                "所有玩家必須公開自己目前持有的線索卡名稱，但不必公開卡牌內容。\n" +
                "精神值低於或等於 2 點的玩家，各抽取一張心理干擾卡。",

            eventType: "reveal_clue_names"
        },
        {
            id: "EVENT-12",
            name: "最後的倒數",
            sheet: "09",
            imageNumber: "06",

            description:
                "鐘聲再次響起，你們感覺時間已經所剩不多。\n\n" +
                "若本回合結束時全隊仍未成功逃離，每位玩家精神值減少 1 點。\n" +
                "若本回合成功逃離，則不執行此效果。",

            eventType: "final_countdown"
        }
    ];

    const events = eventDefinitions.map(event => ({
        id: event.id,
        category: "事件卡",
        name: event.name,

        image:
            `${ASSET}/events/sheet${event.sheet}-card${event.imageNumber}.png`,

        description: event.description,

        eventType: event.eventType,

        effect: {
            type: "manual",
            value: null
        },

        confirmed: true
    }));

    window.NIGHTROAD_DATA_PARTS.events = events;

})();
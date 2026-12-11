// Maps browser URLs to screens and washer identifiers.
export const webLinking = {
  prefixes: [],
  config: {
    screens: {
      LaundryRoom: {
        path: "",
        initialRouteName: "RoomMain",
        screens: { RoomMain: "", WasherDetails: "washers/:washerId?" },
      },
      MyLaundryTab: {
        path: "my-laundry",
        screens: { MyLaundry: "" },
      },
      HistoryTab: {
        path: "history",
        initialRouteName: "HistoryMain",
        screens: {
          HistoryMain: "",
          ScoreDetails: "score",
        },
      },
    },
  },
};

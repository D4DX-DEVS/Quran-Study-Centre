const mongoose = require("mongoose");

const MenuSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      required: true,
    },
    sequence: {
      type: Number,
      required: true,
    },
    icon: {
      type: String,
      required: true,
    },
    status: {
      type: Boolean,
      required: true,
      default: true,
    },
    isLink: {
      type: Boolean,
      required: true,
      default: false,
    },
    path: {
      type: String,
      required: true,
    },
    hideMenu: {
      type: Boolean,
      required: true,
      default: false,
    },
    hideHeader: {
      type: Boolean,
      required: true,
      default: false,
    },
    showInMenu: {
      type: Boolean,
      required: true,
      default: true,
    },
    element: {
      type: String,
      required: true,
    },
    itemOpenInSlug: {
      type: Boolean,
      required: false,
      default: false,
    },
    franchise: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Franchise",
    },
    menuGroup: {
      type: String,
      required: true,
      default: "",
    },
    // When an Admin last switched Status ON/OFF. A menu with Status OFF is hidden
    // only when this is set, so menus that were OFF before it existed keep showing.
    statusChangedAt: {
      type: Date,
    },
  },

  { timestamps: true }
);

module.exports = mongoose.model("Menu", MenuSchema);

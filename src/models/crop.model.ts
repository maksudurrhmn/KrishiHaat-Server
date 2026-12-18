import { InferSchemaType, model, Schema } from "mongoose";

export const CROP_CATEGORIES = [
  "Fruit",
  "Vegetable",
  "Rice & Grain",
  "Fish",
  "Honey & Dairy",
  "Spice",
] as const;

const cropSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, "Crop name is required."],
      unique: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    category: {
      type: String,
      required: [true, "Crop category is required."],
      enum: CROP_CATEGORIES,
    },
    imageUrl: {
      type: String,
      required: [true, "Crop image is required."],
      trim: true,
    },
    season: {
      type: String,
      required: [true, "Crop season is required."],
      trim: true,
    },
    description: {
      type: String,
      required: [true, "Crop description is required."],
      trim: true,
      maxlength: 1000,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "crops",
  },
);

export type Crop = InferSchemaType<typeof cropSchema>;

const CropModel = model("Crop", cropSchema);

export default CropModel;

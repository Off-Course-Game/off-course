
import mongoose from "mongoose";
import { countUnicodeCodePoints } from "../utils/stringUtils.js";

const { Schema } = mongoose;

// Prevent sensitive fields from appearing in serialized documents.
function removeSensitiveFields(_document, ret) {
    delete ret.passwordHash;
    delete ret.__v;

    return ret;
}

const userSchema = new Schema(
    {
        username: {
            type: String,
            required: [true, "Username is required"],
            unique: true,
            trim: true,
            lowercase: true,
            minlength: 3,
            maxlength: 30,
            match: /^[a-z0-9_-]+$/
        },

        passwordHash: {
            type: String,
            required: [true, "Password hash is required"],
            select: false
        },

        characterName: {
            type: String,
            required: [true, "Character name is required"],
            trim: true,
            validate: {
                validator: value => {
                    const length = countUnicodeCodePoints(value);
                    return length >= 1 && length <= 40;
                },
                message: "Character name must contain 1-40 characters"
            }
        },

        email: {
            type: String,
            required: [true, "Email is required"],
            unique: true,
            trim: true,
            lowercase: true,
            maxlength: 254,
            match: [
                /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                "Please enter a valid email address"
            ]
        },

        tutorialCompleted: {
            type: Boolean,
            required: true,
            default: false
        }
    },
    {
        strict: "throw",
        timestamps: true,

        toJSON: {
            transform: removeSensitiveFields
        },

        toObject: {
            transform: removeSensitiveFields
        }
    }
);

export default mongoose.model("User", userSchema);

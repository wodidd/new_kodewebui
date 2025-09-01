import mongoose, { Document } from 'mongoose';

// User roles (inline definition to avoid import issues)
export enum UserRole {
  USER = 'user',
  ADMIN = 'admin',
  TOOL_EXECUTOR = 'tool-executor',
  UNVERIFIED = 'unverified'
}

// Interface for database User document
export interface UserDocument extends Document {
  _id: mongoose.Types.ObjectId;
  username: string;
  email: string;
  passwordHash?: string;
  role: UserRole;
  permissions: string[];
  isVerified: boolean;
  lastActivity: Date;
  createdAt: Date;
  updatedAt: Date;
  oauthProvider?: string;
  oauthId?: string;
}

// Mongoose schema definition
const userSchema = new mongoose.Schema<UserDocument>({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    maxlength: 50
  },
  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true,
    maxlength: 320
  },
  passwordHash: {
    type: String,
    maxlength: 255
  },
  role: {
    type: String,
    enum: Object.values(UserRole),
    default: UserRole.UNVERIFIED
  },
  permissions: [{
    type: String,
    maxlength: 100
  }],
  isVerified: {
    type: Boolean,
    default: false
  },
  lastActivity: {
    type: Date,
    default: Date.now
  },
  oauthProvider: String,
  oauthId: String
}, {
  timestamps: true
});

// Indexes for performance
userSchema.index({ email: 1 });
userSchema.index({ username: 1 });
userSchema.index({ oauthProvider: 1, oauthId: 1 });

// Add methods to the schema
userSchema.methods.toJSON = function() {
  const userObject = this.toObject();
  delete userObject.passwordHash;
  return userObject;
};

// Create the model
const User = mongoose.models.User || mongoose.model<UserDocument>('User', userSchema);

export { User };

// Static methods class
export class UserModel {
  static async findById(id: string): Promise<UserDocument | null> {
    try {
      return await User.findById(id);
    } catch (error) {
      console.error('Error finding user by ID:', id, error);
      return null;
    }
  }

  static async findByEmail(email: string): Promise<UserDocument | null> {
    try {
      return await User.findOne({ email: email.toLowerCase().trim() });
    } catch (error) {
      console.error('Error finding user by email:', email, error);
      return null;
    }
  }

  static async findByUsername(username: string): Promise<UserDocument | null> {
    try {
      return await User.findOne({ username });
    } catch (error) {
      console.error('Error finding user by username:', username, error);
      return null;
    }
  }

  static async findByOAuth(oauthProvider: string, oauthId: string): Promise<UserDocument | null> {
    try {
      return await User.findOne({ oauthProvider, oauthId });
    } catch (error) {
      console.error('Error finding user by OAuth:', oauthProvider, oauthId, error);
      return null;
    }
  }

  static async create(userData: Partial<UserDocument>): Promise<UserDocument> {
    try {
      const newUserData = {
        ...userData,
        role: userData.role || UserRole.UNVERIFIED,
        permissions: userData.permissions || [],
        isVerified: userData.isVerified || false,
        lastActivity: new Date(),
      };
      return await User.create(newUserData);
    } catch (error) {
      console.error('Error creating user:', error);
      throw error;
    }
  }

  static async updateById(id: string, updates: Partial<UserDocument>): Promise<boolean> {
    try {
      const result = await User.updateOne(
        { _id: new mongoose.Types.ObjectId(id) },
        {
          ...updates,
          updatedAt: new Date()
        },
        { runValidators: true }
      );
      return result.modifiedCount > 0;
    } catch (error) {
      console.error('Error updating user by ID:', id, error);
      return false;
    }
  }

  static async updateLastActivity(id: string): Promise<boolean> {
    try {
      const result = await User.updateOne(
        { _id: new mongoose.Types.ObjectId(id) },
        { lastActivity: new Date() }
      );
      return result.modifiedCount > 0;
    } catch (error) {
      console.error('Error updating last activity for user:', id, error);
      return false;
    }
  }

  static async deleteById(id: string): Promise<boolean> {
    try {
      const result = await User.deleteOne({ _id: new mongoose.Types.ObjectId(id) });
      return result.deletedCount > 0;
    } catch (error) {
      console.error('Error deleting user by ID:', id, error);
      return false;
    }
  }
}
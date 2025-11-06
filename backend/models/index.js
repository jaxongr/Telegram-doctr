const { Sequelize, DataTypes } = require('sequelize');
const config = require('../config/database');

const sequelize = new Sequelize(config.database, config.username, config.password, {
  host: config.host,
  dialect: 'postgres',
  logging: false,
  pool: {
    max: 5,
    min: 0,
    acquire: 30000,
    idle: 10000
  }
});

// User Model
const User = sequelize.define('User', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  telegram_id: {
    type: DataTypes.BIGINT,
    unique: true,
    allowNull: false
  },
  username: DataTypes.STRING,
  first_name: DataTypes.STRING,
  last_name: DataTypes.STRING,
  phone_number: DataTypes.STRING,
  is_admin: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  is_active: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  }
}, {
  tableName: 'users',
  timestamps: true,
  underscored: true
});

// Session Model
const Session = sequelize.define('Session', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  user_id: {
    type: DataTypes.INTEGER,
    references: {
      model: User,
      key: 'id'
    }
  },
  phone_number: {
    type: DataTypes.STRING,
    allowNull: false
  },
  session_string: DataTypes.TEXT,
  is_active: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },
  last_activity: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW
  },
  groups_count: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  messages_read_today: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  }
}, {
  tableName: 'sessions',
  timestamps: true,
  underscored: true
});

// Subscription Model
const Subscription = sequelize.define('Subscription', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  user_id: {
    type: DataTypes.INTEGER,
    references: {
      model: User,
      key: 'id'
    }
  },
  plan_type: {
    type: DataTypes.STRING,
    allowNull: false
  },
  price: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false
  },
  start_date: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW
  },
  end_date: {
    type: DataTypes.DATE,
    allowNull: false
  },
  is_active: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },
  auto_renew: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  }
}, {
  tableName: 'subscriptions',
  timestamps: true,
  underscored: true
});

// Payment Model
const Payment = sequelize.define('Payment', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  user_id: {
    type: DataTypes.INTEGER,
    references: {
      model: User,
      key: 'id'
    }
  },
  subscription_id: {
    type: DataTypes.INTEGER,
    references: {
      model: Subscription,
      key: 'id'
    }
  },
  amount: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false
  },
  payment_method: DataTypes.STRING,
  status: {
    type: DataTypes.STRING,
    defaultValue: 'pending'
  },
  transaction_id: DataTypes.STRING,
  payment_details: DataTypes.JSONB,
  completed_at: DataTypes.DATE
}, {
  tableName: 'payments',
  timestamps: true,
  underscored: true
});

// Group Model
const Group = sequelize.define('Group', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  session_id: {
    type: DataTypes.INTEGER,
    references: {
      model: Session,
      key: 'id'
    }
  },
  telegram_id: {
    type: DataTypes.BIGINT,
    allowNull: false
  },
  title: DataTypes.STRING(500),
  username: DataTypes.STRING,
  members_count: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  is_active: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },
  last_message_read: DataTypes.DATE,
  messages_read_count: {
    type: DataTypes.BIGINT,
    defaultValue: 0
  }
}, {
  tableName: 'groups',
  timestamps: true,
  underscored: true
});

// Statistics Model
const Statistics = sequelize.define('Statistics', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  user_id: {
    type: DataTypes.INTEGER,
    references: {
      model: User,
      key: 'id'
    }
  },
  date: {
    type: DataTypes.DATEONLY,
    defaultValue: DataTypes.NOW
  },
  messages_read: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  groups_active: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  session_uptime_minutes: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  }
}, {
  tableName: 'statistics',
  timestamps: true,
  underscored: true
});

// PricingPlan Model
const PricingPlan = sequelize.define('PricingPlan', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false
  },
  type: {
    type: DataTypes.STRING,
    allowNull: false
  },
  price: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false
  },
  duration_days: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  max_sessions: {
    type: DataTypes.INTEGER,
    defaultValue: 1
  },
  max_groups: {
    type: DataTypes.INTEGER,
    defaultValue: 300
  },
  features: DataTypes.JSONB,
  is_active: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  }
}, {
  tableName: 'pricing_plans',
  timestamps: true,
  underscored: true
});

// Associations
User.hasMany(Session, { foreignKey: 'user_id' });
Session.belongsTo(User, { foreignKey: 'user_id' });

User.hasMany(Subscription, { foreignKey: 'user_id' });
Subscription.belongsTo(User, { foreignKey: 'user_id' });

User.hasMany(Payment, { foreignKey: 'user_id' });
Payment.belongsTo(User, { foreignKey: 'user_id' });

Session.hasMany(Group, { foreignKey: 'session_id' });
Group.belongsTo(Session, { foreignKey: 'session_id' });

User.hasMany(Statistics, { foreignKey: 'user_id' });
Statistics.belongsTo(User, { foreignKey: 'user_id' });

module.exports = {
  sequelize,
  User,
  Session,
  Subscription,
  Payment,
  Group,
  Statistics,
  PricingPlan
};
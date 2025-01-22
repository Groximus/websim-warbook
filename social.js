import { eventSystem, EVENTS } from './events.js';

export class SocialManager {
  constructor(room) {
    this.room = room;
    this.socialData = null;
    this.allSocialData = [];
    this.socialDataMap = {};
    this.lastCounts = {
      followers: 0,
      following: 0,
      lastFollowers: [],
      lastFollowing: []
    };

    this.setupSubscriptions();
  }

  setupSubscriptions() {
    this.room.collection('social').subscribe(this.handleSocialUpdate.bind(this));
  }

  handleSocialUpdate(updatedSocial) {
    this.allSocialData = updatedSocial;
    this.socialDataMap = this.allSocialData.reduce((map, data) => {
      map[data.username] = data;
      return map;
    }, {});

    const prevSocialData = this.socialData;
    this.socialData = this.socialDataMap[this.room.party.client.username];

    if (this.socialData) {
      this.checkForChanges(prevSocialData);
      eventSystem.emit(EVENTS.SOCIAL_UPDATED, { socialData: this.socialData });
    } else {
      this.createInitialSocialData();
    }
  }

  async createInitialSocialData() {
    try {
      const data = await this.room.collection('social').create({
        username: this.room.party.client.username,
        followers: [],
        following: []
      });
      this.socialDataMap[data.username] = data;
      this.socialData = data;
      eventSystem.emit(EVENTS.SOCIAL_UPDATED, { socialData: data });
    } catch (err) {
      console.error('Error creating social data:', err);
    }
  }

  checkForChanges(prevData) {
    if (!prevData || !this.socialData) return;
    
    // Check followers changes
    const newFollowers = this.socialData.followers.filter(
      f => !prevData.followers.includes(f)
    );
    const lostFollowers = prevData.followers.filter(
      f => !this.socialData.followers.includes(f)
    );

    // Check following changes
    const newFollowing = this.socialData.following.filter(
      f => !prevData.following.includes(f)
    );
    const unfollowed = prevData.following.filter(
      f => !this.socialData.following.includes(f)
    );

    // Emit events for changes
    [...newFollowers, ...lostFollowers, ...newFollowing, ...unfollowed].forEach(username => {
      eventSystem.emit(EVENTS.SOCIAL_UPDATED, {
        type: 'relationship_changed',
        username,
        changes: {
          newFollowers,
          lostFollowers,
          newFollowing,
          unfollowed
        }
      });
    });
  }
}
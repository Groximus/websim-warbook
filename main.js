// ... existing code ...

function findClosestUsersByFollowers(N) {
  if (!socialData || !allSocialData) return [];

  const playerFollowersCount = socialData.followers.length;

  // Exclude the current user
  const otherUsers = allSocialData.filter(u => u.username !== room.party.client.username);

  // Compute the absolute difference in follower counts
  otherUsers.forEach(u => {
    u.followerCountDiff = Math.abs(u.followers.length - playerFollowersCount);
  });

  // Sort by follower count difference
  otherUsers.sort((a, b) => a.followerCountDiff - b.followerCountDiff);

  // Return top N users
  return otherUsers.slice(0, N);
}

// ... existing code ...

function showLeaderboards() {
  // Prepare the leaderboard data
  const leaderboardData = allSocialData
    .filter(user => user !== undefined && user !== null) 
    .map(user => {
      const armyData = armies.find(a => a.username === user.username);
      return {
        username: user.username,
        followersCount: user.followers ? user.followers.length : 0, 
        army: armyData
      };
    });

  // Sort by followers count descending
  leaderboardData.sort((a, b) => b.followersCount - a.followersCount);

  // Take top 100
  const top100 = leaderboardData.slice(0, 100);

  // Helper function to sanitize content
  function sanitizeHTML(text) {
    const element = document.createElement('div');
    element.textContent = text;
    return element.innerHTML;
  }

  // Create modal div
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.innerHTML = `
    <div class="modal-content">
      <h2>Leaderboard</h2>
      <div id="leaderboard-list">
        <!-- Leaderboard entries will go here -->
      </div>
      <button id="close-leaderboard-button">Close</button>
    </div>
  `;
  document.body.appendChild(modal);

  // Fill the leaderboard list
  const leaderboardList = modal.querySelector('#leaderboard-list');
  leaderboardList.innerHTML = '';

  top100.forEach((user, index) => {
    // Create a div for each entry
    const entry = document.createElement('div');
    entry.className = 'leaderboard-entry';
    
    const safeUsername = sanitizeHTML(user.username || 'Unknown');

    let armyHTML = '';
    if (user.army && user.army.army) {
      const armyUnitsDiv = document.createElement('div');
      armyUnitsDiv.className = 'army-units';

      Object.entries(user.army.army).forEach(([unitName, count]) => {
        const safeUnitName = sanitizeHTML(unitName);
        const unitDiv = document.createElement('div');
        unitDiv.className = 'army-unit';

        const img = document.createElement('img');
        img.src = getUnitSprite(safeUnitName);

        const countSpan = document.createElement('span');
        countSpan.textContent = `x${count}`;

        unitDiv.appendChild(img);
        unitDiv.appendChild(countSpan);
        armyUnitsDiv.appendChild(unitDiv);
      });

      armyHTML = armyUnitsDiv.outerHTML;
    } else {
      armyHTML = '<p>No saved army</p>';
    }

    entry.innerHTML = `
      <div class="leaderboard-rank">${index + 1}</div>
      <div class="leaderboard-info">
        <div class="leaderboard-username">${safeUsername}</div>
        <div class="leaderboard-followers">Followers: ${user.followersCount}</div>
      </div>
      ${armyHTML}
    `;

    leaderboardList.appendChild(entry);
  });

  // Close button event listener
  modal.querySelector('#close-leaderboard-button').addEventListener('click', () => {
    document.body.removeChild(modal);
  });

  // Add click handler to close when clicking outside modal content
  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      document.body.removeChild(modal);
    }
  });
}

// ... existing code ...

// ... rest of your code ...
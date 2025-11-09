// ===== src/js/app.js =====

// If you import CSS, keep it commented in Browserify builds
// import "../css/style.css";

const Web3 = require("web3");
const contract = require("@truffle/contract");
const votingArtifacts = require("../../build/contracts/Voting.json");
const VotingContract = contract(votingArtifacts);

window.App = {
  account: null,
  instance: null,

  // -------- Boot ----------
  init: async function () {
    try {
      await App._connectWallet();
      await App._loadContract();
      App._bindUI();
      await App.refreshDates();
      await App.refreshCandidates();
      await App.refreshVoteButtonState();
      console.log("✅ DApp ready");
    } catch (err) {
      console.error("❌ Init error:", err);
      alert(
        "Failed to initialize DApp. Check console for details. Make sure MetaMask is connected to Ganache (Localhost 7545) and contracts are migrated."
      );
    }
  },

  // -------- Wallet / Provider ----------
  _connectWallet: async function () {
    if (!window.ethereum) {
      // Fallback provider (use only for read; txs need MM)
      console.warn(
        "No window.ethereum. Falling back to http://127.0.0.1:7545 (read-only)."
      );
      window.eth = new Web3(
        new Web3.providers.HttpProvider("http://127.0.0.1:7545")
      );
      throw new Error("MetaMask not detected. Please install/connect MetaMask.");
    }

    // Request accounts
    const accounts = await window.ethereum.request({
      method: "eth_requestAccounts",
    });
    if (!accounts || !accounts.length) {
      throw new Error("No accounts authorized in MetaMask.");
    }

    // Save primary account
    App.account = accounts[0];
    $("#accountAddress").html("Your Account: " + App.account);

    // React to account / network changes
    window.ethereum.on("accountsChanged", (accs) => {
      App.account = accs && accs.length ? accs[0] : null;
      $("#accountAddress").html("Your Account: " + (App.account || "—"));
      console.log("🔄 Account changed:", App.account);
    });
    window.ethereum.on("chainChanged", () => {
      // Force reload to pick up correct network/artifacts
      window.location.reload();
    });

    // Set web3 provider
    window.eth = new Web3(window.ethereum);
  },

  // -------- Contract ----------
  _loadContract: async function () {
    VotingContract.setProvider(window.ethereum);
    // Set sensible defaults for txs
    VotingContract.defaults({ from: App.account, gas: 6_654_755 });

    App.instance = await VotingContract.deployed();
    if (!App.instance || !App.instance.address) {
      throw new Error(
        "Voting contract not deployed. Run `truffle migrate --reset`."
      );
    }
    console.log("✅ Contract @", App.instance.address);
  },

  // -------- UI Bindings ----------
  _bindUI: function () {
    // Safety: bind once DOM is ready
    $(document).ready(function () {
      $("#addCandidate").off("click").on("click", App.addCandidate);
      $("#addDate").off("click").on("click", App.setDates);
      $("#voteButton").off("click").on("click", App.vote);
    });
  },

  // -------- Helpers ----------
  _getUnixFromInput: function (id) {
    const v = document.getElementById(id)?.value;
    if (!v) return null;
    const ms = Date.parse(v);
    return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
  },

  _appendCandidateRow: function ({ id, name, party, votes }) {
    const row = `
      <tr>
        <td>
          <input class="form-check-input" type="radio" name="candidate" value="${id}" id="cand_${id}">
          ${name}
        </td>
        <td>${party}</td>
        <td>${votes}</td>
      </tr>`;
    $("#boxCandidate").append(row);
  },

  // -------- Data Refreshers ----------
  refreshDates: async function () {
    try {
      const result = await App.instance.getDates();
      const startDate = new Date(result[0].toNumber() * 1000);
      const endDate = new Date(result[1].toNumber() * 1000);
      $("#dates").text(
        `${startDate.toDateString()} - ${endDate.toDateString()}`
      );
    } catch (err) {
      console.warn("No dates set yet or call failed:", err.message);
    }
  },

  refreshCandidates: async function () {
    try {
      $("#boxCandidate").empty();
      const countBN = await App.instance.getCountCandidates();
      const count = countBN.toNumber ? countBN.toNumber() : parseInt(countBN);

      for (let i = 1; i <= count; i++) {
        const data = await App.instance.getCandidate(i);
        const id = data[0].toNumber ? data[0].toNumber() : parseInt(data[0]);
        const name = data[1];
        const party = data[2];
        const votes = data[3].toNumber ? data[3].toNumber() : parseInt(data[3]);
        App._appendCandidateRow({ id, name, party, votes });
      }
      window.countCandidates = count;
    } catch (err) {
      console.error("Failed to load candidates:", err);
      alert("Failed to load candidates. Check console/logs.");
    }
  },

  refreshVoteButtonState: async function () {
    try {
      const voted = await App.instance.checkVote({ from: App.account });
      // Enable button if NOT voted yet
      $("#voteButton").attr("disabled", !!voted);
    } catch (err) {
      console.warn("checkVote failed:", err.message);
      // If check fails, keep button disabled to be safe
      $("#voteButton").attr("disabled", true);
    }
  },

  // -------- Actions ----------
  addCandidate: async function () {
    try {
      const nameCandidate = $("#name").val().trim();
      const partyCandidate = $("#party").val().trim();
      if (!nameCandidate || !partyCandidate) {
        alert("Please enter both candidate name and party.");
        return;
      }
      const tx = await App.instance.addCandidate(nameCandidate, partyCandidate, {
        from: App.account,
      });
      console.log("✅ addCandidate tx:", tx.tx || tx.transactionHash || tx);
      alert("Candidate added successfully!");
      await App.refreshCandidates();
    } catch (err) {
      console.error("❌ addCandidate error:", err);
      alert(App._txErrMsg(err, "Failed to add candidate"));
    }
  },

  setDates: async function () {
    try {
      const startUnix = App._getUnixFromInput("startDate");
      const endUnix = App._getUnixFromInput("endDate");
      if (!startUnix || !endUnix || endUnix <= startUnix) {
        alert("Please provide valid Start/End dates (End must be after Start).");
        return;
      }
      const tx = await App.instance.setDates(startUnix, endUnix, {
        from: App.account,
      });
      console.log("✅ setDates tx:", tx.tx || tx.transactionHash || tx);
      await App.refreshDates();
      alert("Voting dates set.");
    } catch (err) {
      console.error("❌ setDates error:", err);
      alert(App._txErrMsg(err, "Failed to set dates"));
    }
  },

  vote: async function () {
    try {
      const candidateID = $("input[name='candidate']:checked").val();
      if (!candidateID) {
        $("#msg").html("<p>Please vote for a candidate.</p>");
        return;
      }
      const tx = await App.instance.vote(parseInt(candidateID, 10), {
        from: App.account,
      });
      console.log("✅ vote tx:", tx.tx || tx.transactionHash || tx);
      $("#voteButton").attr("disabled", true);
      $("#msg").html("<p>Voted</p>");
      // Optional: refresh UI instead of full reload
      await App.refreshCandidates();
    } catch (err) {
      console.error("❌ vote error:", err);
      alert(App._txErrMsg(err, "Failed to submit vote"));
    }
  },

  // -------- Error prettifier ----------
  _txErrMsg: function (err, fallback) {
    // MetaMask user rejection
    if (err && (err.code === 4001 || /User denied/i.test(err.message))) {
      return "Transaction rejected in MetaMask.";
    }
    // Common revert / VM errors
    if (err && /revert|invalid opcode|execution reverted/i.test(err.message)) {
      return "Transaction reverted by EVM (check contract rules).";
    }
    return fallback || "Transaction failed.";
  },
};

// -------- Boot on load ----------
window.addEventListener("load", function () {
  // Always prefer MetaMask; fallback only for reads
  if (typeof window.ethereum !== "undefined") {
    window.App.init();
  } else {
    console.warn(
      "No MetaMask. Using HTTP provider for basic reads only (no transactions)."
    );
    window.eth = new Web3(
      new Web3.providers.HttpProvider("http://127.0.0.1:7545")
    );
    // Still try to init (will throw a friendly error)
    window.App.init();
  }
});

import { useEffect, useEffectEvent, useState } from "react";
import { ethers } from "ethers";

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL;
const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS;

if (!BACKEND_URL) {
  throw new Error("VITE_BACKEND_URL must be defined.");
}

if (!CONTRACT_ADDRESS) {
  throw new Error("VITE_CONTRACT_ADDRESS must be defined.");
}

const CONTRACT_ABI = [
  "function administrator() view returns (address)",
  "function addAuthorizedPerson(address person)",
  "function removeAuthorizedPerson(address person)",
  "function createRecord(string cid) returns (uint256)",
  "function revokeRecord(uint256 recordId)",
  "function getAuthorizedPeople() view returns (address[])",
  "function getAllRecordIds() view returns (uint256[])",
  "function getRecord(uint256 recordId) view returns ((uint256 id, string cid, uint256 creationTimestamp, address issuer, bool exists, bool revoked))",
  "function verifyRecord(uint256 recordId) view returns (bool)",
  "function isAuthorizedPerson(address person) view returns (bool)",
  "event RecordCreated(uint256 indexed recordId, string cid, address indexed createdBy)"
];

const contractInterface = new ethers.Interface(CONTRACT_ABI);

const SESSION_KEY = "egovernance-session";

const formatAddress = (value) =>
  value ? `${value.slice(0, 6)}...${value.slice(-4)}` : "";

const formatTimestamp = (value) => {
  if (!value) {
    return "Unknown";
  }

  return new Date(Number(value) * 1000).toLocaleString();
};

const readSession = () => {
  try {
    const value = localStorage.getItem(SESSION_KEY);
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
};

const saveSession = (session) => {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
};

const clearSession = () => {
  localStorage.removeItem(SESSION_KEY);
};

const decodeJwtPayload = (token) => {
  try {
    const [, payload] = token.split(".");
    if (!payload) {
      return null;
    }

    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(normalized.length + ((4 - normalized.length % 4) % 4), "=");
    return JSON.parse(window.atob(padded));
  } catch {
    return null;
  }
};

const parseError = (error) => {
  if (error?.info?.error?.message) {
    return error.info.error.message;
  }

  if (error?.shortMessage) {
    return error.shortMessage;
  }

  if (error?.reason) {
    return error.reason;
  }

  if (error?.message) {
    return error.message;
  }

  return "Something went wrong.";
};

const getEthereum = () => {
  if (!window.ethereum) {
    throw new Error("No injected wallet found. Install MetaMask or another EIP-1193 wallet.");
  }

  return window.ethereum;
};

const getBrowserProvider = async () => {
  const ethereum = getEthereum();
  return new ethers.BrowserProvider(ethereum);
};

const getContract = async (withSigner = false) => {
  const provider = await getBrowserProvider();

  if (withSigner) {
    const signer = await provider.getSigner();
    return new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
  }

  return new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, provider);
};

const apiRequest = async (path, options = {}) => {
  const response = await fetch(`${BACKEND_URL}${path}`, options);
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Request failed.");
  }

  return data;
};

const loginWithWallet = async () => {
  const provider = await getBrowserProvider();
  const accounts = await provider.send("eth_requestAccounts", []);
  const walletAddress = ethers.getAddress(accounts[0]);
  const nonceResult = await apiRequest(`/api/auth/nonce/${walletAddress}`);
  const signer = await provider.getSigner();
  const signature = await signer.signMessage(
    `Sign this nonce to login: ${nonceResult.nonce}`
  );

  const loginResult = await apiRequest("/api/auth/login", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ walletAddress, signature })
  });

  const session = {
    token: loginResult.token,
    walletAddress: loginResult.walletAddress,
    isAdministrator: loginResult.isAdministrator,
    isAuthorized: loginResult.isAuthorized
  };

  saveSession(session);
  return session;
};

const uploadDocument = async (token, file) => {
  const formData = new FormData();
  formData.append("document", file);

  return apiRequest("/api/upload", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`
    },
    body: formData
  });
};

function StatusPanel({ account, session, onLogout, networkName }) {
  return (
    <section className="panel panel-soft status-panel">
      <div>
        <p className="eyebrow">Session</p>
      </div>
      <div className="status-grid">
        <div>
          <span className="muted-label">Wallet</span>
          <strong>{formatAddress(account || session?.walletAddress)}</strong>
        </div>
        <div>
          <span className="muted-label">Role</span>
          <strong>{session?.isAdministrator ? "Administrator" : session?.isAuthorized ? "Authorized person" : "None"}</strong>
        </div>
        <div>
          <span className="muted-label">Network</span>
          <strong>{networkName || "Unknown"}</strong>
        </div>
      </div>
      <button className="secondary-button" onClick={onLogout} type="button">
        Disconnect
      </button>
    </section>
  );
}

function LoginPanel({ busy, onLogin }) {
  return (
    <div className="login-layout">
      <header className="login-header">
        <h1 className="login-title">E-Governance</h1>
      </header>
      <section className="panel login-card">
        <p className="eyebrow">Wallet Access</p>
        <p className="section-copy">
          Sign the backend nonce to enter the appropriate dashboard.
        </p>
        <button className="primary-button" disabled={busy} onClick={onLogin} type="button">
          {busy ? "Connecting..." : "Connect Wallet"}
        </button>
      </section>
    </div>
  );
}

function ToastViewport({ toasts, onDismiss }) {
  if (!toasts.length) {
    return null;
  }

  return (
    <div className="toast-viewport" aria-live="polite" aria-atomic="true">
      {toasts.map((toast) => (
        <div className={`toast toast-${toast.kind}`} key={toast.id}>
          <span className="toast-message">{toast.message}</span>
          <button className="toast-close" onClick={() => onDismiss(toast.id)} type="button">
            Close
          </button>
        </div>
      ))}
    </div>
  );
}

function VerifyRecordSection({ notify }) {
  const [recordId, setRecordId] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const handleVerify = async (event) => {
    event.preventDefault();
    setBusy(true);
    setResult(null);

    try {
      const contract = await getContract(false);
      const normalizedId = recordId.trim();
      const [isValid, record] = await Promise.all([
        contract.verifyRecord(normalizedId),
        contract.getRecord(normalizedId)
      ]);

      setResult({
        isValid,
        record
      });
    } catch (err) {
      notify("error", parseError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel">
      <div className="section-heading">
        <p className="eyebrow">Verification</p>
      </div>
      <form className="stack-form" onSubmit={handleVerify}>
        <label>
          <span>Record ID</span>
          <input
            min="1"
            onChange={(event) => setRecordId(event.target.value)}
            placeholder="Enter an on-chain record ID"
            required
            type="number"
            value={recordId}
          />
        </label>
        <button className="primary-button" disabled={busy} type="submit">
          {busy ? "Checking..." : "Verify Record"}
        </button>
      </form>
      {result ? (
        <div className={`result-card ${result.isValid ? "result-valid" : "result-revoked"}`}>
          <div className="result-banner">
            {result.isValid ? "Valid record" : "Record exists but is revoked"}
          </div>
          <dl className="detail-grid">
            <div>
              <dt>ID</dt>
              <dd>{result.record.id.toString()}</dd>
            </div>
            <div>
              <dt>Issuer</dt>
              <dd>{result.record.issuer}</dd>
            </div>
            <div>
              <dt>Created</dt>
              <dd>{formatTimestamp(result.record.creationTimestamp)}</dd>
            </div>
            <div>
              <dt>CID</dt>
              <dd className="mono-wrap">{result.record.cid}</dd>
            </div>
          </dl>
        </div>
      ) : null}
    </section>
  );
}

function AdminRecordsSection({ notify, token }) {
  const [createFile, setCreateFile] = useState(null);
  const [createBusy, setCreateBusy] = useState(false);
  const [createFeedback, setCreateFeedback] = useState("");

  const [revokeRecordId, setRevokeRecordId] = useState("");
  const [revokeBusy, setRevokeBusy] = useState(false);

  const [replaceRecordId, setReplaceRecordId] = useState("");
  const [replaceFile, setReplaceFile] = useState(null);
  const [replaceBusy, setReplaceBusy] = useState(false);
  const [replaceFeedback, setReplaceFeedback] = useState("");

  const [verifyRecordId, setVerifyRecordId] = useState("");
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyResult, setVerifyResult] = useState(null);

  const handleCreate = async (event) => {
    event.preventDefault();

    if (!createFile) {
      notify("error", "Select a file to upload.");
      return;
    }

    setCreateBusy(true);
    setCreateFeedback("");

    try {
      const uploadResult = await uploadDocument(token, createFile);
      const contract = await getContract(true);
      const transaction = await contract.createRecord(uploadResult.cid);
      const receipt = await transaction.wait();
      const createdLog = receipt.logs
        .map((log) => {
          try {
            return contractInterface.parseLog(log);
          } catch {
            return null;
          }
        })
        .find((log) => log?.name === "RecordCreated");
      const createdRecordId = createdLog?.args.recordId?.toString();

      notify("success", `Record created. CID ${uploadResult.cid}. Tx ${receipt.hash}`);
      if (createdRecordId) {
        setCreateFeedback(`Record created successfully. New record ID: ${createdRecordId}.`);
      }
      setCreateFile(null);
      event.target.reset();
    } catch (err) {
      notify("error", parseError(err));
    } finally {
      setCreateBusy(false);
    }
  };

  const handleRevoke = async (event) => {
    event.preventDefault();
    setRevokeBusy(true);

    try {
      const contract = await getContract(true);
      const transaction = await contract.revokeRecord(revokeRecordId.trim());
      const receipt = await transaction.wait();

      notify("success", `Record ${revokeRecordId.trim()} revoked. Tx ${receipt.hash}`);
      setRevokeRecordId("");
    } catch (err) {
      notify("error", parseError(err));
    } finally {
      setRevokeBusy(false);
    }
  };

  const handleReplace = async (event) => {
    event.preventDefault();

    if (!replaceFile) {
      notify("error", "Select the replacement document.");
      return;
    }

    setReplaceBusy(true);
    setReplaceFeedback("");

    try {
      const uploadResult = await uploadDocument(token, replaceFile);
      const contract = await getContract(true);
      const revokeTransaction = await contract.revokeRecord(replaceRecordId.trim());
      await revokeTransaction.wait();

      const createTransaction = await contract.createRecord(uploadResult.cid);
      const createReceipt = await createTransaction.wait();
      const createdLog = createReceipt.logs
        .map((log) => {
          try {
            return contractInterface.parseLog(log);
          } catch {
            return null;
          }
        })
        .find((log) => log?.name === "RecordCreated");
      const createdRecordId = createdLog?.args.recordId?.toString();

      notify(
        "success",
        `Record ${replaceRecordId.trim()} revoked and replacement created. New CID ${uploadResult.cid}. Tx ${createReceipt.hash}`
      );
      if (createdRecordId) {
        setReplaceFeedback(`Replacement record created successfully. New record ID: ${createdRecordId}.`);
      }
      setReplaceRecordId("");
      setReplaceFile(null);
      event.target.reset();
    } catch (err) {
      notify("error", parseError(err));
    } finally {
      setReplaceBusy(false);
    }
  };

  const handleVerify = async (event) => {
    event.preventDefault();
    setVerifyBusy(true);
    setVerifyResult(null);

    try {
      const contract = await getContract(false);
      const normalizedId = verifyRecordId.trim();
      const [isValid, record] = await Promise.all([
        contract.verifyRecord(normalizedId),
        contract.getRecord(normalizedId)
      ]);

      setVerifyResult({ isValid, record });
    } catch (err) {
      notify("error", parseError(err));
    } finally {
      setVerifyBusy(false);
    }
  };

  return (
    <section className="panel records-panel">
      <div className="section-heading">
        <p className="eyebrow">Records</p>
      </div>
      <div className="records-grid">
        <section className="records-subsection">
          <p className="records-label">Add</p>
          <form className="stack-form" onSubmit={handleCreate}>
            <label>
              <span>Document</span>
              <input accept="*/*" onChange={(event) => setCreateFile(event.target.files?.[0] || null)} required type="file" />
            </label>
            <button className="primary-button" disabled={createBusy} type="submit">
              {createBusy ? "Uploading..." : "Upload And Create"}
            </button>
          </form>
          {createFeedback ? <p className="feedback feedback-success">{createFeedback}</p> : null}
        </section>

        <section className="records-subsection">
          <p className="records-label">Remove</p>
          <form className="stack-form" onSubmit={handleRevoke}>
            <label>
              <span>Record ID</span>
              <input min="1" onChange={(event) => setRevokeRecordId(event.target.value)} required type="number" value={revokeRecordId} />
            </label>
            <button className="secondary-button" disabled={revokeBusy} type="submit">
              {revokeBusy ? "Submitting..." : "Revoke Record"}
            </button>
          </form>
        </section>

        <section className="records-subsection records-subsection-wide">
          <p className="records-label">Update</p>
          <form className="stack-form" onSubmit={handleReplace}>
            <label>
              <span>Existing record ID</span>
              <input min="1" onChange={(event) => setReplaceRecordId(event.target.value)} required type="number" value={replaceRecordId} />
            </label>
            <label>
              <span>Replacement document</span>
              <input accept="*/*" onChange={(event) => setReplaceFile(event.target.files?.[0] || null)} required type="file" />
            </label>
            <button className="primary-button" disabled={replaceBusy} type="submit">
              {replaceBusy ? "Processing..." : "Replace Record"}
            </button>
          </form>
          {replaceFeedback ? <p className="feedback feedback-success">{replaceFeedback}</p> : null}
        </section>

        <section className="records-subsection records-subsection-wide">
          <p className="records-label">Verify</p>
          <form className="stack-form" onSubmit={handleVerify}>
            <label>
              <span>Record ID</span>
              <input
                min="1"
                onChange={(event) => setVerifyRecordId(event.target.value)}
                placeholder="Enter an on-chain record ID"
                required
                type="number"
                value={verifyRecordId}
              />
            </label>
            <button className="primary-button" disabled={verifyBusy} type="submit">
              {verifyBusy ? "Checking..." : "Verify Record"}
            </button>
          </form>
          {verifyResult ? (
            <div className={`result-card ${verifyResult.isValid ? "result-valid" : "result-revoked"}`}>
              <div className="result-banner">
                {verifyResult.isValid ? "Valid record" : "Record exists but is revoked"}
              </div>
              <dl className="detail-grid">
                <div>
                  <dt>ID</dt>
                  <dd>{verifyResult.record.id.toString()}</dd>
                </div>
                <div>
                  <dt>Issuer</dt>
                  <dd>{verifyResult.record.issuer}</dd>
                </div>
                <div>
                  <dt>Created</dt>
                  <dd>{formatTimestamp(verifyResult.record.creationTimestamp)}</dd>
                </div>
                <div>
                  <dt>CID</dt>
                  <dd className="mono-wrap">{verifyResult.record.cid}</dd>
                </div>
              </dl>
            </div>
          ) : null}
        </section>
      </div>
    </section>
  );
}

function AuthoritySection({ isAdministrator, notify }) {
  const [authorizedPeople, setAuthorizedPeople] = useState([]);
  const [mutationBusy, setMutationBusy] = useState(false);
  const [addressInput, setAddressInput] = useState("");

  useEffect(() => {
    let active = true;

    const loadAuthorizedPeople = async () => {
      try {
        const contract = await getContract(false);
        const people = await contract.getAuthorizedPeople();

        if (active) {
          setAuthorizedPeople(people);
        }
      } catch (err) {
        if (active) {
          notify("error", parseError(err));
        }
      }
    };

    loadAuthorizedPeople().catch((err) => {
      if (active) {
        notify("error", parseError(err));
      }
    });

    return () => {
      active = false;
    };
  }, [notify]);

  const mutateAuthority = async (mode) => {
    setMutationBusy(true);

    try {
      const normalizedAddress = ethers.getAddress(addressInput.trim());
      const contract = await getContract(true);
      const [isCurrentlyAuthorized, contractAdministrator] = await Promise.all([
        contract.isAuthorizedPerson(normalizedAddress),
        contract.administrator()
      ]);

      if (mode === "grant" && isCurrentlyAuthorized) {
        throw new Error("Address is already authorized.");
      }

      if (mode === "revoke" && normalizedAddress === ethers.getAddress(contractAdministrator)) {
        throw new Error("Administrator must remain authorized.");
      }

      if (mode === "revoke" && !isCurrentlyAuthorized) {
        throw new Error("Address is not currently authorized.");
      }

      const transaction =
        mode === "grant"
          ? await contract.addAuthorizedPerson(normalizedAddress)
          : await contract.removeAuthorizedPerson(normalizedAddress);

      await transaction.wait();
      notify(
        "success",
        mode === "grant"
          ? `${normalizedAddress} is now authorized.`
          : `${normalizedAddress} authority revoked.`
      );
      await getContract(false).then((contract) => contract.getAuthorizedPeople()).then((people) => {
        setAuthorizedPeople(people);
      });
      setAddressInput("");
    } catch (err) {
      notify("error", parseError(err));
    } finally {
      setMutationBusy(false);
    }
  };

  const handleAuthoritySubmit = (event) => {
    event.preventDefault();
    const mode = event.nativeEvent.submitter?.dataset.mode ?? "grant";
    mutateAuthority(mode);
  };

  return (
    <section className="panel authority-panel">
      <div className="section-heading">
        <p className="eyebrow">Authority</p>
      </div>
      <div className="authority-controls">
        {isAdministrator ? (
          <form className="inline-form" onSubmit={handleAuthoritySubmit}>
            <input
              onChange={(event) => setAddressInput(event.target.value)}
              placeholder="0x..."
              required
              value={addressInput}
            />
            <button className="primary-button" data-mode="grant" disabled={mutationBusy} type="submit">
              Grant
            </button>
            <button className="secondary-button" data-mode="revoke" disabled={mutationBusy} type="submit">
              Revoke
            </button>
          </form>
        ) : (
          <p className="feedback feedback-muted">Connected user is authorized but not the contract administrator.</p>
        )}
      </div>
      <div className="list-header">
        <strong>Currently Authorized</strong>
      </div>
      <div className="list-shell">
        {authorizedPeople.length ? (
          authorizedPeople.map((address) => (
            <div className="list-row" key={address}>
              <span>{address}</span>
            </div>
          ))
        ) : (
          <p className="list-empty">No addresses loaded.</p>
        )}
      </div>
    </section>
  );
}

function AdminDashboard({ notify, session }) {
  return (
    <div className="dashboard-grid">
      <AdminRecordsSection notify={notify} token={session.token} />
      <AuthoritySection
        isAdministrator={session.isAdministrator}
        notify={notify}
      />
    </div>
  );
}

function PublicDashboard({ notify }) {
  return (
    <div className="dashboard-grid dashboard-grid-public">
      <VerifyRecordSection notify={notify} />
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState(() => readSession());
  const [account, setAccount] = useState("");
  const [networkName, setNetworkName] = useState("");
  const [busy, setBusy] = useState(false);
  const [toasts, setToasts] = useState([]);

  const dismissToast = useEffectEvent((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  });

  const notify = useEffectEvent((kind, message) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setToasts((current) => [...current, { id, kind, message }]);

    window.setTimeout(() => {
      dismissToast(id);
    }, 4000);
  });

  useEffect(() => {
    let active = true;

    const hydrateWalletState = async () => {
      try {
        const provider = await getBrowserProvider();
        const accounts = await provider.send("eth_accounts", []);
        const network = await provider.getNetwork();

        if (!active) {
          return;
        }

        setAccount(accounts[0] ? ethers.getAddress(accounts[0]) : "");
        setNetworkName(network.name === "unknown" ? `Chain ${network.chainId}` : network.name);
      } catch {
        if (!active) {
          return;
        }

        setAccount("");
        setNetworkName("");
      }
    };

    hydrateWalletState();

    const ethereum = window.ethereum;
    if (!ethereum) {
      return () => {
        active = false;
      };
    }

    const handleAccountsChanged = (accounts) => {
      const nextAccount = accounts[0] ? ethers.getAddress(accounts[0]) : "";
      setAccount(nextAccount);

      if (session?.walletAddress && nextAccount.toLowerCase() !== session.walletAddress.toLowerCase()) {
        clearSession();
        setSession(null);
      }
    };

    const handleChainChanged = () => {
      window.location.reload();
    };

    ethereum.on("accountsChanged", handleAccountsChanged);
    ethereum.on("chainChanged", handleChainChanged);

    return () => {
      active = false;
      ethereum.removeListener("accountsChanged", handleAccountsChanged);
      ethereum.removeListener("chainChanged", handleChainChanged);
    };
  }, [session?.walletAddress]);

  useEffect(() => {
    if (!session?.token) {
      return;
    }

    const payload = decodeJwtPayload(session.token);
    const expiresAt = payload?.exp ? payload.exp * 1000 : null;

    if (!expiresAt) {
      return;
    }

    if (expiresAt <= Date.now()) {
      clearSession();
      setSession(null);
      notify("error", "Session expired. Please log in again.");
      return;
    }

    const timeoutId = window.setTimeout(() => {
      clearSession();
      setSession(null);
      notify("error", "Session expired. Please log in again.");
    }, expiresAt - Date.now());

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [notify, session?.token]);

  const handleLogin = async () => {
    setBusy(true);

    try {
      const nextSession = await loginWithWallet();
      setSession(nextSession);
      setAccount(ethers.getAddress(nextSession.walletAddress));
    } catch (err) {
      notify("error", parseError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = () => {
    clearSession();
    setSession(null);
  };

  return (
    <main className="app-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />

      {!session ? (
        <LoginPanel busy={busy} onLogin={handleLogin} />
      ) : (
        <>
          <StatusPanel
            account={account}
            networkName={networkName}
            onLogout={handleLogout}
            session={session}
          />
          {session.isAuthorized ? <AdminDashboard notify={notify} session={session} /> : <PublicDashboard notify={notify} />}
        </>
      )}
      <ToastViewport onDismiss={dismissToast} toasts={toasts} />
    </main>
  );
}

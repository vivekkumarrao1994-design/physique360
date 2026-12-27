"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Profile = {
  id: string;
  email: string;
  full_name: string | null;
  status: string;
  role: string;
  weight: number | null;
  height: number | null;
  age: number | null;
  goal_weight: number | null;
  goal_body_fat: number | null;
};

export default function Home() {
  const [session, setSession] = useState<any>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [tab, setTab] = useState("Dashboard");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const [weight, setWeight] = useState("69");
  const [height, setHeight] = useState("168");
  const [age, setAge] = useState("32");
  const [goalWeight, setGoalWeight] = useState("65");
  const [bodyFat, setBodyFat] = useState("15");
  const [activity, setActivity] = useState("moderate");

  const [food, setFood] = useState("");
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [foods, setFoods] = useState<any[]>([]);
  const [progress, setProgress] = useState<any[]>([]);
  const [photo, setPhoto] = useState<File | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, currentSession) => setSession(currentSession)
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session?.user) loadProfile();
  }, [session]);

  async function loadProfile() {
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", session.user.id)
      .single();

    if (data) {
      setProfile(data);
      setWeight(String(data.weight ?? 69));
      setHeight(String(data.height ?? 168));
      setAge(String(data.age ?? 32));
      setGoalWeight(String(data.goal_weight ?? 65));
      setBodyFat(String(data.goal_body_fat ?? 15));
      loadFoods();
      loadProgress();
    }
  }

  async function authenticate() {
    setLoading(true);
    setMessage("");

    const result =
      mode === "signup"
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password });

    setLoading(false);

    if (result.error) {
      setMessage(result.error.message);
      return;
    }

    if (mode === "signup") {
      setMessage(
        "Registration submitted. Please check your email if confirmation is required. Your account will be available after administrator approval."
      );
    }
  }

  async function loadFoods() {
    const { data } = await supabase
      .from("food_logs")
      .select("*")
      .eq("user_id", session.user.id)
      .order("created_at", { ascending: false });

    setFoods(data || []);
  }

  async function loadProgress() {
    const { data } = await supabase
      .from("weight_logs")
      .select("*")
      .eq("user_id", session.user.id)
      .order("logged_at", { ascending: true });

    setProgress(data || []);
  }

  async function saveProfile() {
    const { error } = await supabase.from("profiles").upsert({
      id: session.user.id,
      email: session.user.email,
      weight: Number(weight),
      height: Number(height),
      age: Number(age),
      goal_weight: Number(goalWeight),
      goal_body_fat: Number(bodyFat),
      activity_level: activity
    });

    setMessage(error ? error.message : "Physique profile saved.");
    if (!error) loadProfile();
  }

  async function addFood() {
    if (!food || !calories) {
      setMessage("Enter at least a food name and calories.");
      return;
    }

    const { error } = await supabase.from("food_logs").insert({
      user_id: session.user.id,
      food_name: food,
      calories: Number(calories),
      protein: Number(protein || 0),
      carbs: Number(carbs || 0),
      fat: Number(fat || 0)
    });

    if (error) {
      setMessage(error.message);
      return;
    }

    setFood("");
    setCalories("");
    setProtein("");
    setCarbs("");
    setFat("");
    setMessage("Food added successfully.");
    loadFoods();
  }

  async function addWeight() {
    const { error } = await supabase.from("weight_logs").insert({
      user_id: session.user.id,
      weight: Number(weight)
    });

    setMessage(error ? error.message : "Progress entry saved.");
    if (!error) loadProgress();
  }

  async function scanLabel() {
    if (!photo) {
      setMessage("Choose a nutrition label photo first.");
      return;
    }

    const form = new FormData();
    form.append("image", photo);

    const response = await fetch("/api/scan-label", {
      method: "POST",
      body: form
    });

    const result = await response.json();

    if (!response.ok) {
      setMessage(result.error || "Could not read label.");
      return;
    }

    setFood(result.food_name || "");
    setCalories(String(result.calories || ""));
    setProtein(String(result.protein || ""));
    setCarbs(String(result.carbs || ""));
    setFat(String(result.fat || ""));
    setMessage("Label scanned. Review the values before adding.");
  }

  async function signOut() {
    await supabase.auth.signOut();
    setProfile(null);
    setSession(null);
  }

  const total = foods.reduce(
    (sum, item) => sum + Number(item.calories || 0),
    0
  );
  const totalProtein = foods.reduce(
    (sum, item) => sum + Number(item.protein || 0),
    0
  );
  const totalCarbs = foods.reduce(
    (sum, item) => sum + Number(item.carbs || 0),
    0
  );
  const totalFat = foods.reduce(
    (sum, item) => sum + Number(item.fat || 0),
    0
  );

  const bmr =
    10 * Number(weight) +
    6.25 * Number(height) -
    5 * Number(age) +
    5;

  const activityFactor =
    activity === "low" ? 1.2 :
    activity === "moderate" ? 1.55 : 1.725;

  const targetCalories = Math.round(bmr * activityFactor - 300);
  const targetProtein = Math.round(Number(weight) * 2);
  const targetFat = Math.round((targetCalories * 0.25) / 9);
  const targetCarbs = Math.round(
    (targetCalories - targetProtein * 4 - targetFat * 9) / 4
  );

  if (!session) {
    return (
      <main className="app-shell">
        <div className="header">
          <div className="logo">PHYSIQUE<span>360</span></div>
          <span className="badge">YOUR FITNESS JOURNEY</span>
        </div>

        <div className="card" style={{ maxWidth: 440, margin: "50px auto" }}>
          <h1>Build your best physique.</h1>
          <p className="muted">
            Track nutrition, monitor progress and work towards your target physique.
          </p>

          <div className="nav">
            <button onClick={() => setMode("login")}>Sign in</button>
            <button onClick={() => setMode("signup")}>Create account</button>
          </div>

          <div className="field">
            <label>Email address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>

          <div className="field">
            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Your password"
            />
          </div>

          <button className="btn full" onClick={authenticate} disabled={loading}>
            {loading ? "Please wait..." : mode === "login" ? "Sign in" : "Register"}
          </button>

          {message && <p className="muted" style={{ marginTop: 16 }}>{message}</p>}
        </div>
      </main>
    );
  }

  if (!profile || profile.status !== "approved") {
    return (
      <main className="app-shell">
        <div className="logo">PHYSIQUE<span>360</span></div>
        <div className="card" style={{ marginTop: 40 }}>
          <h1>Account pending approval</h1>
          <p className="muted">
            Your registration has been received. Please wait for the administrator to approve your account.
          </p>
          <button className="btn btn-secondary" onClick={signOut}>Sign out</button>
        </div>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <div className="header">
        <div className="logo">PHYSIQUE<span>360</span></div>
        <button className="btn btn-secondary" onClick={signOut}>Sign out</button>
      </div>

      <h1>Welcome back!</h1>
      <p className="muted">Your physique journey, measured every day.</p>

      <div className="nav">
        {["Dashboard", "My Physique", "Food Tracker", "Progress"].map((item) => (
          <button
            key={item}
            className={tab === item ? "active" : ""}
            onClick={() => setTab(item)}
          >
            {item}
          </button>
        ))}
        {profile.role === "admin" && (
          <button onClick={() => setTab("Admin")}>Admin</button>
        )}
      </div>

      {message && <div className="card muted">{message}</div>}

      {tab === "Dashboard" && (
        <>
          <div className="grid">
            <div className="card">
              <p className="muted">Today's calories</p>
              <div className="stat">{total}</div>
              <p className="muted">Target: {targetCalories} kcal</p>
            </div>
            <div className="card">
              <p className="muted">Protein consumed</p>
              <div className="stat">{totalProtein}g</div>
              <p className="muted">Target: {targetProtein}g</p>
            </div>
            <div className="card">
              <p className="muted">Carbohydrates</p>
              <div className="stat">{totalCarbs}g</div>
              <p className="muted">Target: {targetCarbs}g</p>
            </div>
            <div className="card">
              <p className="muted">Fat consumed</p>
              <div className="stat">{totalFat}g</div>
              <p className="muted">Target: {targetFat}g</p>
            </div>
          </div>
          <div className="card">
            <h2>Daily nutrition overview</h2>
            <p className="muted">Calories remaining</p>
            <div className="stat green">{Math.max(0, targetCalories - total)} kcal</div>
            <p className="muted">Keep tracking your meals to stay on target.</p>
          </div>
        </>
      )}

      {tab === "My Physique" && (
        <div className="card">
          <h2>Current physique</h2>
          <div className="grid">
            <div className="field">
              <label>Current weight (kg)</label>
              <input value={weight} onChange={(e) => setWeight(e.target.value)} type="number" />
            </div>
            <div className="field">
              <label>Height (cm)</label>
              <input value={height} onChange={(e) => setHeight(e.target.value)} type="number" />
            </div>
            <div className="field">
              <label>Age</label>
              <input value={age} onChange={(e) => setAge(e.target.value)} type="number" />
            </div>
            <div className="field">
              <label>Target weight (kg)</label>
              <input value={goalWeight} onChange={(e) => setGoalWeight(e.target.value)} type="number" />
            </div>
            <div className="field">
              <label>Target body fat (%)</label>
              <input value={bodyFat} onChange={(e) => setBodyFat(e.target.value)} type="number" />
            </div>
            <div className="field">
              <label>Activity level</label>
              <select value={activity} onChange={(e) => setActivity(e.target.value)}>
                <option value="low">Sedentary</option>
                <option value="moderate">Moderately active</option>
                <option value="high">Very active</option>
              </select>
            </div>
          </div>
          <div className="card">
            <h2>Calculated daily targets</h2>
            <div className="grid">
              <div><p className="muted">Calories</p><div className="stat">{targetCalories}</div></div>
              <div><p className="muted">Protein</p><div className="stat">{targetProtein}g</div></div>
              <div><p className="muted">Carbs</p><div className="stat">{targetCarbs}g</div></div>
              <div><p className="muted">Fat</p><div className="stat">{targetFat}g</div></div>
            </div>
          </div>
          <button className="btn full" onClick={saveProfile}>Save physique</button>
          <button className="btn btn-secondary full" style={{ marginTop: 10 }} onClick={addWeight}>Log current weight</button>
        </div>
      )}

      {tab === "Food Tracker" && (
        <>
          <div className="card">
            <h2>Add food manually</h2>
            <div className="field"><label>Food name</label><input value={food} onChange={(e) => setFood(e.target.value)} placeholder="e.g. Paneer" /></div>
            <div className="grid">
              <div className="field"><label>Calories</label><input type="number" value={calories} onChange={(e) => setCalories(e.target.value)} /></div>
              <div className="field"><label>Protein (g)</label><input type="number" value={protein} onChange={(e) => setProtein(e.target.value)} /></div>
              <div className="field"><label>Carbs (g)</label><input type="number" value={carbs} onChange={(e) => setCarbs(e.target.value)} /></div>
              <div className="field"><label>Fat (g)</label><input type="number" value={fat} onChange={(e) => setFat(e.target.value)} /></div>
            </div>
            <button className="btn full" onClick={addFood}>Add food</button>
          </div>

          <div className="card">
            <h2>Scan nutrition label</h2>
            <p className="muted">Take a photo or upload a food nutrition label.</p>
            <div className="field">
              <input type="file" accept="image/*" capture="environment" onChange={(e) => setPhoto(e.target.files?.[0] || null)} />
            </div>
            <button className="btn btn-secondary full" onClick={scanLabel}>Read nutrition label</button>
            <p className="muted">Always review scanned values before adding them.</p>
          </div>

          <div className="card">
            <h2>Today's food entries</h2>
            {foods.length === 0 ? <p className="muted">No food entries yet.</p> : foods.map((item) => (
              <div key={item.id} style={{ padding: 12, borderBottom: "1px solid var(--border)" }}>
                <strong>{item.food_name}</strong>
                <p className="muted">{item.calories} kcal · P {item.protein}g · C {item.carbs}g · F {item.fat}g</p>
              </div>
            ))}
          </div>
        </>
      )}

      {tab === "Progress" && (
        <div className="card">
          <h2>Weight progress</h2>
          <p className="muted">Your recorded weight entries.</p>
          {progress.length === 0 ? <p className="muted">No progress entries yet.</p> : progress.map((entry) => (
            <div key={entry.id} style={{ padding: 12, borderBottom: "1px solid var(--border)" }}>
              <strong>{entry.weight} kg</strong>
              <span className="muted"> — {new Date(entry.logged_at).toLocaleDateString()}</span>
            </div>
          ))}
        </div>
      )}

      {tab === "Admin" && profile.role === "admin" && (
        <AdminPanel />
      )}
    </main>
  );
}

function AdminPanel() {
  const [users, setUsers] = useState<any[]>([]);
  const [message, setMessage] = useState("");

  async function loadUsers() {
    const { data, error } = await supabase
      .from("profiles")
      .select("id,email,full_name,status,role")
      .order("created_at", { ascending: false });

    if (error) setMessage(error.message);
    else setUsers(data || []);
  }

  useEffect(() => { loadUsers(); }, []);

  async function updateStatus(id: string, status: string) {
    const { error } = await supabase
      .from("profiles")
      .update({ status })
      .eq("id", id);

    setMessage(error ? error.message : "User updated.");
    loadUsers();
  }

  return (
    <div className="card">
      <h2>Administrator dashboard</h2>
      {message && <p className="muted">{message}</p>}
      {users.map((user) => (
        <div key={user.id} style={{ padding: 14, borderBottom: "1px solid var(--border)" }}>
          <strong>{user.email}</strong>
          <p className="muted">Status: {user.status} · Role: {user.role}</p>
          {user.status !== "approved" && (
            <button className="btn" onClick={() => updateStatus(user.id, "approved")}>Approve</button>
          )}
          {user.status !== "rejected" && (
            <button className="btn btn-danger" style={{ marginLeft: 8 }} onClick={() => updateStatus(user.id, "rejected")}>Reject</button>
          )}
        </div>
      ))}
    </div>
  );
}

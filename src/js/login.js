const loginForm = document.getElementById("loginForm");

loginForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const voter_id = document.getElementById("voter-id").value;
  const password = document.getElementById("password").value;
  const token = voter_id;

  const headers = {
    method: "GET",
    Authorization: `Bearer ${token}`,
  };

  fetch("http://127.0.0.1:8082/login", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      voter_id: document.getElementById("voter-id").value,
      password: document.getElementById("password").value,
    }),
  })
    .then((res) => {
      if (!res.ok) throw new Error("Login failed");
      return res.json();
    })
    .then((data) => {
      console.log("✅ Login success:", data);

      if (data.role === "admin") {
        // redirect to admin dashboard
        window.location.href = `/admin.html?Authorization=Bearer ${data.token}`;
      } else if (data.role === "user") {
        // redirect to user homepage
        window.location.href = `/index.html?Authorization=Bearer ${data.token}`;
      } else {
        alert("Unknown role — contact support.");
      }
    })

    .catch((err) => console.error("❌", err));
});

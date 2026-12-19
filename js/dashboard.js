// =================================
// SV PORTFOLIO CMS
// ADMIN DASHBOARD
// =================================

const db = supabaseClient;

let currentProfile = null;


// =================================
// SECURITY CHECK
// =================================

async function checkAdmin() {

    const { data: sessionData, error: sessionError } =
        await db.auth.getSession();

    if (sessionError || !sessionData.session) {
        window.location.href = "login.html";
        return false;
    }

    const user = sessionData.session.user;

    const { data: admin, error } = await db
        .from("admin_users")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle();

    if (error || !admin) {
        await db.auth.signOut();
        window.location.href = "login.html";
        return false;
    }

    return true;
}


// =================================
// NAVIGATION
// =================================

function showSection(sectionId) {

    document.querySelectorAll(".content-section")
        .forEach(section => {
            section.classList.remove("active");
        });

    document.querySelectorAll(".menu-link")
        .forEach(button => {
            button.classList.remove("active");
        });

    const target = document.getElementById(sectionId);

    if (!target) return;

    target.classList.add("active");

    const activeButton = document.querySelector(
        `.menu-link[data-section="${sectionId}"]`
    );

    if (activeButton) {
        activeButton.classList.add("active");
    }

    const titles = {
        overview: "Dashboard Overview",
        profile: "My Profile",
        projects: "Project Management",
        skills: "Skills Management",
        about: "About Me",
        social: "Social Links"
    };

    document.getElementById("pageTitle").textContent =
        titles[sectionId] || "Dashboard";

    if (sectionId === "profile") loadProfile();
    if (sectionId === "projects") loadProjects();
    if (sectionId === "skills") loadSkills();
    if (sectionId === "social") loadSocialLinks();
    if (sectionId === "about") loadProfile();
}


document.querySelectorAll(".menu-link").forEach(button => {

    button.addEventListener("click", () => {
        showSection(button.dataset.section);
    });

});


// =================================
// DASHBOARD STATISTICS
// =================================

async function loadStatistics() {

    const [projects, skills, socials] = await Promise.all([

        db.from("projects")
            .select("*", { count: "exact", head: true }),

        db.from("skills")
            .select("*", { count: "exact", head: true }),

        db.from("social_links")
            .select("*", { count: "exact", head: true })

    ]);

    if (projects.error) throw projects.error;
    if (skills.error) throw skills.error;
    if (socials.error) throw socials.error;

    document.getElementById("totalProjects").textContent =
        projects.count ?? 0;

    document.getElementById("totalSkills").textContent =
        skills.count ?? 0;

    document.getElementById("totalSocial").textContent =
        socials.count ?? 0;
}


// =================================
// PROFILE MANAGEMENT
// =================================

async function loadProfile() {

    const { data, error } = await db
        .from("profiles")
        .select("*")
        .order("id", { ascending: true })
        .limit(1);

    if (error) {
        alert(error.message);
        return;
    }

    currentProfile = data?.[0] || null;

    if (!currentProfile) return;

    document.getElementById("fullName").value =
        currentProfile.full_name || "";

    document.getElementById("role").value =
        currentProfile.role || "";

    document.getElementById("profileEmail").value =
        currentProfile.email || "";

    document.getElementById("profileDescription").value =
        currentProfile.description || "";

    document.getElementById("aboutDescription").value =
        currentProfile.description || "";

    if (currentProfile.profile_image) {
        document.getElementById("profilePreview").src =
            currentProfile.profile_image;
    }

}


// UPLOAD PROFILE IMAGE

async function uploadImage(file, folder) {

    if (!file) return null;

    const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ];

    if (!allowedTypes.includes(file.type)) {
        throw new Error("Only JPG, PNG and WebP images are allowed.");
    }

    if (file.size > 5 * 1024 * 1024) {
        throw new Error("Image must be smaller than 5 MB.");
    }

    const extension = file.name.split(".").pop().toLowerCase();

    const fileName =
        `${folder}/${Date.now()}-${crypto.randomUUID()}.${extension}`;

    const { error } = await db.storage
        .from("portfolio-images")
        .upload(fileName, file, {
            cacheControl: "3600",
            upsert: false
        });

    if (error) throw error;

    const { data } = db.storage
        .from("portfolio-images")
        .getPublicUrl(fileName);

    return data.publicUrl;

}


// DELETE IMAGE FROM STORAGE

async function deleteStoredImage(publicUrl) {

    if (!publicUrl) return;

    const marker = "/storage/v1/object/public/portfolio-images/";

    const position = publicUrl.indexOf(marker);

    if (position === -1) return;

    const path = decodeURIComponent(
        publicUrl.substring(position + marker.length)
    );

    const { error } = await db.storage
        .from("portfolio-images")
        .remove([path]);

    if (error) throw error;

}


// PROFILE FORM

document.getElementById("profileForm")
.addEventListener("submit", async function(e) {

    e.preventDefault();

    const button = this.querySelector('[type="submit"]');

    button.disabled = true;
    button.textContent = "Saving...";

    try {

        const file = document.getElementById("profileImage").files[0];

        let imageUrl = currentProfile?.profile_image || null;

        if (file) {

            const newImage = await uploadImage(file, "profile");

            if (imageUrl) {
                await deleteStoredImage(imageUrl);
            }

            imageUrl = newImage;

        }

        const profileData = {

            full_name: document.getElementById("fullName").value.trim(),

            role: document.getElementById("role").value.trim(),

            email: document.getElementById("profileEmail").value.trim(),

            description: document.getElementById("profileDescription").value.trim(),

            profile_image: imageUrl,

            updated_at: new Date().toISOString()

        };

        let result;

        if (currentProfile) {

            result = await db
                .from("profiles")
                .update(profileData)
                .eq("id", currentProfile.id);

        } else {

            result = await db
                .from("profiles")
                .insert(profileData);

        }

        if (result.error) throw result.error;

        document.getElementById("profileImage").value = "";

        await loadProfile();

        alert("Profile saved successfully!");

    } catch(error) {

        alert(error.message);

    } finally {

        button.disabled = false;
        button.textContent = "Save Profile";

    }

});


// PROFILE PHOTO PREVIEW

document.getElementById("profileImage")
.addEventListener("change", function() {

    const file = this.files[0];

    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        alert("Please select a JPG, PNG or WebP image.");
        this.value = "";
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        alert("Image must be smaller than 5 MB.");
        this.value = "";
        return;
    }

    document.getElementById("profilePreview").src =
        URL.createObjectURL(file);

});


// REMOVE PROFILE PHOTO

document.getElementById("removePhotoBtn")
.addEventListener("click", async function() {

    if (!currentProfile?.profile_image) {
        alert("No saved profile photo.");
        return;
    }

    if (!confirm("Remove your profile photo?")) return;

    try {

        await deleteStoredImage(currentProfile.profile_image);

        const { error } = await db
            .from("profiles")
            .update({
                profile_image: null,
                updated_at: new Date().toISOString()
            })
            .eq("id", currentProfile.id);

        if (error) throw error;

        document.getElementById("profilePreview").src =
            "https://placehold.co/150x150/242424/65d6a0?text=SV";

        await loadProfile();

        alert("Profile photo removed!");

    } catch(error) {

        alert(error.message);

    }

});


// =================================
// PROJECT MANAGEMENT
// =================================

async function loadProjects() {

    const { data, error } = await db
        .from("projects")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        document.getElementById("projectList").textContent = error.message;
        return;
    }

    const list = document.getElementById("projectList");

    list.replaceChildren();

    if (!data.length) {
        list.textContent = "No projects added yet.";
        return;
    }

    data.forEach(project => {

        const item = document.createElement("div");
        item.className = "data-item";

        const info = document.createElement("div");

        const title = document.createElement("strong");
        title.textContent = project.title;

        const description = document.createElement("p");
        description.textContent =
            `${project.description || "No description"} · ${project.year || ""}`;

        info.append(title, description);

        const actions = document.createElement("div");
        actions.className = "data-actions";

        const edit = document.createElement("button");
        edit.className = "edit-btn";
        edit.textContent = "Edit";
        edit.addEventListener("click", () => editProject(project));

        const remove = document.createElement("button");
        remove.className = "delete-btn";
        remove.textContent = "Delete";
        remove.addEventListener("click", () => deleteProject(project));

        actions.append(edit, remove);
        item.append(info, actions);
        list.appendChild(item);

    });

}


// EDIT PROJECT

function editProject(project) {

    document.getElementById("projectId").value = project.id;
    document.getElementById("projectTitle").value = project.title || "";
    document.getElementById("projectDescription").value = project.description || "";
    document.getElementById("projectUrl").value = project.project_url || "";
    document.getElementById("githubUrl").value = project.github_url || "";
    document.getElementById("projectYear").value = project.year || "";

    document.getElementById("projectImage").value = "";

    document.getElementById("cancelProjectEdit").hidden = false;

    showSection("projects");

    document.getElementById("projectForm").scrollIntoView({
        behavior: "smooth"
    });

}


// SAVE PROJECT

document.getElementById("projectForm")
.addEventListener("submit", async function(e) {

    e.preventDefault();

    const button = this.querySelector('[type="submit"]');

    button.disabled = true;
    button.textContent = "Saving...";

    try {

        const id = document.getElementById("projectId").value;

        const { data: oldProject, error: fetchError } = id
            ? await db.from("projects").select("*").eq("id", id).single()
            : { data: null, error: null };

        if (fetchError) throw fetchError;

        const file = document.getElementById("projectImage").files[0];

        let imageUrl = oldProject?.image_url || null;

        if (file) {

            const newImage = await uploadImage(file, "projects");

            if (imageUrl) {
                await deleteStoredImage(imageUrl);
            }

            imageUrl = newImage;

        }

        const projectData = {

            title: document.getElementById("projectTitle").value.trim(),

            description: document.getElementById("projectDescription").value.trim(),

            image_url: imageUrl,

            project_url: document.getElementById("projectUrl").value.trim() || null,

            github_url: document.getElementById("githubUrl").value.trim() || null,

            year: document.getElementById("projectYear").value
                ? Number(document.getElementById("projectYear").value)
                : null

        };

        const result = id
            ? await db.from("projects").update(projectData).eq("id", id)
            : await db.from("projects").insert(projectData);

        if (result.error) throw result.error;

        this.reset();
        document.getElementById("projectId").value = "";
        document.getElementById("cancelProjectEdit").hidden = true;

        await loadProjects();
        await loadStatistics();

        alert("Project saved successfully!");

    } catch(error) {

        alert(error.message);

    } finally {

        button.disabled = false;
        button.textContent = "Save Project";

    }

});


// DELETE PROJECT

async function deleteProject(project) {

    if (!confirm(`Delete "${project.title}"?`)) return;

    try {

        const { error } = await db
            .from("projects")
            .delete()
            .eq("id", project.id);

        if (error) throw error;

        if (project.image_url) {
            await deleteStoredImage(project.image_url);
        }

        await loadProjects();
        await loadStatistics();

        alert("Project deleted!");

    } catch(error) {

        alert(error.message);

    }

}


// CANCEL PROJECT EDIT

document.getElementById("cancelProjectEdit")
.addEventListener("click", () => {

    document.getElementById("projectForm").reset();
    document.getElementById("projectId").value = "";
    document.getElementById("cancelProjectEdit").hidden = true;

});


// =================================
// SKILLS MANAGEMENT
// =================================

async function loadSkills() {

    const { data, error } = await db
        .from("skills")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        document.getElementById("skillList").textContent = error.message;
        return;
    }

    const list = document.getElementById("skillList");

    list.replaceChildren();

    if (!data.length) {
        list.textContent = "No skills added yet.";
        return;
    }

    data.forEach(skill => {

        const item = document.createElement("div");
        item.className = "data-item";

        const info = document.createElement("div");

        const title = document.createElement("strong");
        title.textContent = skill.skill_name;

        const category = document.createElement("p");
        category.textContent = skill.category || "General";

        info.append(title, category);

        const actions = document.createElement("div");
        actions.className = "data-actions";

        const edit = document.createElement("button");
        edit.className = "edit-btn";
        edit.textContent = "Edit";

        edit.addEventListener("click", () => {

            document.getElementById("skillId").value = skill.id;
            document.getElementById("skillName").value = skill.skill_name;
            document.getElementById("skillCategory").value = skill.category || "";

            showSection("skills");

        });

        const remove = document.createElement("button");
        remove.className = "delete-btn";
        remove.textContent = "Delete";

        remove.addEventListener("click", async () => {

            if (!confirm(`Delete ${skill.skill_name}?`)) return;

            const { error } = await db
                .from("skills")
                .delete()
                .eq("id", skill.id);

            if (error) {
                alert(error.message);
                return;
            }

            await loadSkills();
            await loadStatistics();

        });

        actions.append(edit, remove);
        item.append(info, actions);
        list.appendChild(item);

    });

}


// SAVE SKILL

document.getElementById("skillForm")
.addEventListener("submit", async function(e) {

    e.preventDefault();

    const id = document.getElementById("skillId").value;

    const skillData = {

        skill_name: document.getElementById("skillName").value.trim(),

        category: document.getElementById("skillCategory").value.trim()

    };

    try {

        const result = id
            ? await db.from("skills").update(skillData).eq("id", id)
            : await db.from("skills").insert(skillData);

        if (result.error) throw result.error;

        this.reset();

        document.getElementById("skillId").value = "";

        await loadSkills();
        await loadStatistics();

        alert("Skill saved successfully!");

    } catch(error) {

        alert(error.message);

    }

});


// CANCEL SKILL EDIT

document.getElementById("cancelSkillEdit")
.addEventListener("click", () => {

    document.getElementById("skillForm").reset();
    document.getElementById("skillId").value = "";

});


// =================================
// ABOUT ME
// =================================

document.getElementById("aboutForm")
.addEventListener("submit", async function(e) {

    e.preventDefault();

    const description =
        document.getElementById("aboutDescription").value.trim();

    try {

        if (!currentProfile) {
            alert("Please save your profile details first.");
            return;
        }

        const { error } = await db
            .from("profiles")
            .update({
                description: description,
                updated_at: new Date().toISOString()
            })
            .eq("id", currentProfile.id);

        if (error) throw error;

        await loadProfile();

        alert("About information updated!");

    } catch(error) {

        alert(error.message);

    }

});


// =================================
// SOCIAL LINKS
// =================================

async function loadSocialLinks() {

    const { data, error } = await db
        .from("social_links")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        document.getElementById("socialList").textContent = error.message;
        return;
    }

    const list = document.getElementById("socialList");

    list.replaceChildren();

    if (!data.length) {
        list.textContent = "No social links added yet.";
        return;
    }

    data.forEach(link => {

        const item = document.createElement("div");
        item.className = "data-item";

        const info = document.createElement("div");

        const title = document.createElement("strong");
        title.textContent = link.platform;

        const url = document.createElement("p");
        url.textContent = link.url;

        info.append(title, url);

        const actions = document.createElement("div");
        actions.className = "data-actions";

        const edit = document.createElement("button");
        edit.className = "edit-btn";
        edit.textContent = "Edit";

        edit.addEventListener("click", () => {

            document.getElementById("socialId").value = link.id;
            document.getElementById("socialPlatform").value = link.platform;
            document.getElementById("socialUrl").value = link.url;

            document.getElementById("cancelSocialEdit").hidden = false;

        });

        const remove = document.createElement("button");
        remove.className = "delete-btn";
        remove.textContent = "Delete";

        remove.addEventListener("click", async () => {

            if (!confirm("Delete this social link?")) return;

            const { error } = await db
                .from("social_links")
                .delete()
                .eq("id", link.id);

            if (error) {
                alert(error.message);
                return;
            }

            await loadSocialLinks();
            await loadStatistics();

        });

        actions.append(edit, remove);
        item.append(info, actions);
        list.appendChild(item);

    });

}


// SAVE SOCIAL LINK

document.getElementById("socialForm")
.addEventListener("submit", async function(e) {

    e.preventDefault();

    const id = document.getElementById("socialId").value;

    const socialData = {

        platform: document.getElementById("socialPlatform").value,

        url: document.getElementById("socialUrl").value.trim()

    };

    try {

        const result = id
            ? await db.from("social_links").update(socialData).eq("id", id)
            : await db.from("social_links").insert(socialData);

        if (result.error) throw result.error;

        this.reset();

        document.getElementById("socialId").value = "";
        document.getElementById("cancelSocialEdit").hidden = true;

        await loadSocialLinks();
        await loadStatistics();

        alert("Social link saved!");

    } catch(error) {

        alert(error.message);

    }

});


// CANCEL SOCIAL EDIT

document.getElementById("cancelSocialEdit")
.addEventListener("click", () => {

    document.getElementById("socialForm").reset();
    document.getElementById("socialId").value = "";
    document.getElementById("cancelSocialEdit").hidden = true;

});


// =================================
// LOGOUT
// =================================

document.getElementById("logoutBtn")
.addEventListener("click", async () => {

    if (!confirm("Are you sure you want to logout?")) return;

    await db.auth.signOut();

    window.location.href = "login.html";

});


// =================================
// INITIALIZE DASHBOARD
// =================================

async function initializeDashboard() {

    try {

        const isAdmin = await checkAdmin();

        if (!isAdmin) return;

        await loadProfile();
        await loadStatistics();

    } catch(error) {

        alert("Dashboard error: " + error.message);

    }

}

initializeDashboard();
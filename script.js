/* =========================================
   NAVIGATION MOBILE
========================================= */

const menuBtn = document.getElementById("menuBtn");
const nav = document.getElementById("navMenu");

menuBtn.addEventListener("click", () => {

    nav.classList.toggle("mobile");

});


document.querySelectorAll("#navMenu a").forEach(link => {

    link.addEventListener("click", () => {

        nav.classList.remove("mobile");

    });

});



/* =========================================
   DARK / LIGHT MODE
========================================= */

const themeBtn = document.getElementById("themeBtn");

themeBtn.addEventListener("click", () => {

    document.body.classList.toggle("light");

    if (document.body.classList.contains("light")) {

        themeBtn.textContent = "☾";

    } else {

        themeBtn.textContent = "☼";

    }

});



/* =========================================
   SCROLL REVEAL
========================================= */

const observer = new IntersectionObserver(

    entries => {

        entries.forEach(entry => {

            if (entry.isIntersecting) {

                entry.target.classList.add("visible");

                observer.unobserve(entry.target);

            }

        });

    },

    {
        threshold: 0.12
    }

);


document.querySelectorAll(".reveal").forEach(element => {

    observer.observe(element);

});



/* =========================================
   CUSTOM CURSOR
========================================= */

const cursor = document.querySelector(".cursor");
const ring = document.querySelector(".cursor-ring");


window.addEventListener("mousemove", event => {

    cursor.style.left = event.clientX + "px";
    cursor.style.top = event.clientY + "px";

    ring.style.left = event.clientX + "px";
    ring.style.top = event.clientY + "px";

});


document.querySelectorAll("a, button, .skill-card, .project-card").forEach(element => {

    element.addEventListener("mouseenter", () => {

        ring.style.width = "55px";
        ring.style.height = "55px";

    });


    element.addEventListener("mouseleave", () => {

        ring.style.width = "35px";
        ring.style.height = "35px";

    });

});



/* =========================================
   3D TILT
========================================= */

document.querySelectorAll(".tilt").forEach(card => {

    card.addEventListener("mousemove", event => {

        const rect = card.getBoundingClientRect();

        const x =
            ((event.clientX - rect.left) / rect.width - 0.5) * 12;

        const y =
            ((event.clientY - rect.top) / rect.height - 0.5) * -12;


        card.style.transform = `

            perspective(900px)

            rotateX(${y}deg)

            rotateY(${x}deg)

            translateY(-3px)

        `;

    });


    card.addEventListener("mouseleave", () => {

        card.style.transform = "";

    });

});



/* =========================================
   PROJECT FILTER
========================================= */

const filters =
    document.querySelectorAll(".filter");

const projects =
    document.querySelectorAll(".project-card");


filters.forEach(filter => {

    filter.addEventListener("click", () => {

        filters.forEach(button => {

            button.classList.remove("active");

        });


        filter.classList.add("active");


        const category =
            filter.dataset.filter;


        projects.forEach(project => {

            if (category === "all") {

                project.classList.remove("hidden");

            } else {

                const categories =
                    project.dataset.category;

                if (categories.includes(category)) {

                    project.classList.remove("hidden");

                } else {

                    project.classList.add("hidden");

                }

            }

        });

    });

});



/* =========================================
   PROJECT MODAL
========================================= */

const modal =
    document.getElementById("projectModal");

const modalContent =
    document.getElementById("modalContent");

const closeModal =
    document.getElementById("closeModal");


const projectData = {

    chatbot: {

        type: "IA × WEB · 2026",

        title: "Chatbot intelligent",

        description:

            "Développement d'un chatbot avec une interface web et intégration d'une API d'intelligence artificielle. Le projet permet de gérer plusieurs domaines.",

        items: [

            [
                "Objectif",
                "Créer une interface web permettant d'interagir avec un assistant IA."
            ],

            [
                "Fonctionnalités",
                "Gestion des domaines général, santé, droit et programmation."
            ],

            [
                "Approche",
                "Interface web + communication avec une API d'intelligence artificielle."
            ],

            [
                "Évolution",
                "Ajouter historique des conversations, authentification et statistiques."
            ]

        ]

    },


    cafe: {

        type: "WEB · 2025",

        title: "Menu de café par QR Code",

        description:

            "Création d'un site web permettant aux clients d'accéder au menu d'un café directement depuis leur smartphone.",

        items: [

            [
                "Objectif",
                "Digitaliser le menu du café."
            ],

            [
                "Fonctionnalités",
                "Produits, catégories, prix et QR Code."
            ],

            [
                "Approche",
                "Créer une interface simple et adaptée au smartphone."
            ],

            [
                "Évolution",
                "Ajouter commande en ligne, gestion du stock et dashboard."
            ]

        ]

    },


    parking: {

        type: "ARDUINO · JUIN 2026",

        title: "Smart Parking",

        description:

            "Réalisation d'un système de parking intelligent utilisant un capteur ultrason HC-SR04, un servomoteur et un écran LCD I2C.",

        items: [

            [
                "Objectif",
                "Automatiser l'ouverture et la fermeture d'une barrière."
            ],

            [
                "Composants",
                "Arduino, HC-SR04, servomoteur et LCD I2C."
            ],

            [
                "Fonctionnement",
                "Le système mesure la distance et contrôle automatiquement la barrière."
            ],

            [
                "Évolution",
                "Connecter le parking à une interface web et afficher les places disponibles."
            ]

        ]

    }

};



document.querySelectorAll(".details-btn").forEach(button => {

    button.addEventListener("click", () => {

        const project =
            projectData[button.dataset.project];


        let itemsHTML = "";


        project.items.forEach(item => {

            itemsHTML += `

                <div class="modal-item">

                    <strong>
                        ${item[0]}
                    </strong>

                    <span>
                        ${item[1]}
                    </span>

                </div>

            `;

        });


        modalContent.innerHTML = `

            <div class="modal-type">
                ${project.type}
            </div>

            <h2>
                ${project.title}
            </h2>

            <p>
                ${project.description}
            </p>

            <div class="modal-grid">
                ${itemsHTML}
            </div>

        `;


        modal.classList.add("active");

        document.body.style.overflow = "hidden";

    });

});



function closeProjectModal() {

    modal.classList.remove("active");

    document.body.style.overflow = "";

}


closeModal.addEventListener(
    "click",
    closeProjectModal
);


document
    .querySelector(".modal-background")
    .addEventListener(
        "click",
        closeProjectModal
    );


document.addEventListener(
    "keydown",
    event => {

        if (event.key === "Escape") {

            closeProjectModal();

        }

    }
);



/* =========================================
   PARTICLES
========================================= */

const canvas =
    document.getElementById("particles");

const ctx =
    canvas.getContext("2d");


let particles = [];


function resizeCanvas() {

    canvas.width =
        window.innerWidth *
        window.devicePixelRatio;

    canvas.height =
        window.innerHeight *
        window.devicePixelRatio;


    ctx.setTransform(
        window.devicePixelRatio,
        0,
        0,
        window.devicePixelRatio,
        0,
        0
    );


    particles = [];


    const count =
        Math.min(
            60,
            Math.floor(window.innerWidth / 22)
        );


    for (let i = 0; i < count; i++) {

        particles.push({

            x:
                Math.random() *
                window.innerWidth,

            y:
                Math.random() *
                window.innerHeight,

            vx:
                (Math.random() - .5) * .25,

            vy:
                (Math.random() - .5) * .25,

            size:
                Math.random() * 1.5 + .4

        });

    }

}


function animateParticles() {

    ctx.clearRect(
        0,
        0,
        window.innerWidth,
        window.innerHeight
    );


    const accent =
        getComputedStyle(document.documentElement)
            .getPropertyValue("--cyan");


    particles.forEach(particle => {

        particle.x += particle.vx;
        particle.y += particle.vy;


        if (
            particle.x < 0 ||
            particle.x > window.innerWidth
        ) {

            particle.vx *= -1;

        }


        if (
            particle.y < 0 ||
            particle.y > window.innerHeight
        ) {

            particle.vy *= -1;

        }


        ctx.beginPath();

        ctx.arc(
            particle.x,
            particle.y,
            particle.size,
            0,
            Math.PI * 2
        );


        ctx.fillStyle = accent;

        ctx.globalAlpha = .22;

        ctx.fill();

    });


    for (
        let i = 0;
        i < particles.length;
        i++
    ) {

        for (
            let j = i + 1;
            j < particles.length;
            j++
        ) {

            const a = particles[i];
            const b = particles[j];


            const distance =
                Math.hypot(
                    a.x - b.x,
                    a.y - b.y
                );


            if (distance < 120) {

                ctx.beginPath();

                ctx.moveTo(
                    a.x,
                    a.y
                );

                ctx.lineTo(
                    b.x,
                    b.y
                );


                ctx.strokeStyle = accent;

                ctx.globalAlpha =
                    (1 - distance / 120) *
                    .05;

                ctx.stroke();

            }

        }

    }


    ctx.globalAlpha = 1;

    requestAnimationFrame(
        animateParticles
    );

}


resizeCanvas();

window.addEventListener(
    "resize",
    resizeCanvas
);

animateParticles();
import type { Sample, Requirement, Priority } from "../../types/project";
const confirmed = (
  title: string,
  detail: string,
  quote: string,
): Requirement => ({ status: "Confirmed", title, detail, quote });
const unclear = (
  title: string,
  detail: string,
  quote: string,
  question: string,
  priority: Priority = "High",
): Requirement => ({
  status: "Unclear",
  title,
  detail,
  quote,
  question,
  priority,
});
const missing = (
  title: string,
  detail: string,
  question: string,
  priority: Priority = "High",
): Requirement => ({ status: "Missing", title, detail, question, priority });
export const samples: Sample[] = [
  {
    name: "E-commerce website",
    objective: "Sell small-batch ceramics online.",
    text: "We’re opening an online shop for our small-batch ceramics. We need a product catalogue with filters for colour and size. Please include a cart and card checkout.\n\nWe might offer local pickup too. It would be great to go live before the festive season. I can share some photos next week.",
    items: [
      confirmed(
        "Product catalogue",
        "Let shoppers filter ceramics by colour and size.",
        "We need a product catalogue with filters for colour and size.",
      ),
      confirmed(
        "Cart and checkout",
        "Provide a cart with card payments.",
        "Please include a cart and card checkout.",
      ),
      unclear(
        "Local pickup",
        "Pickup would change the checkout flow.",
        "We might offer local pickup too.",
        "Should checkout offer delivery only or delivery and local pickup?",
      ),
      unclear(
        "Launch date",
        "The season gives no firm deadline.",
        "before the festive season",
        "What date should the shop be ready to take orders?",
      ),
      missing(
        "Budget",
        "The spending limit affects platform choices.",
        "What budget is available for the initial launch?",
      ),
      missing(
        "Shipping regions",
        "Order fulfilment depends on coverage.",
        "Will you ship domestically only or internationally too?",
        "Medium",
      ),
    ],
  },
  {
    name: "Mobile application",
    objective: "Help studio members manage class bookings.",
    text: "Our yoga studio needs a mobile app for members to book classes. Members must be able to cancel bookings in the app.\n\nMaybe send reminders as well. We’d like it to work on most phones and feel as simple as our paper timetable.",
    items: [
      confirmed(
        "Class booking",
        "Build a mobile booking flow for studio members.",
        "Our yoga studio needs a mobile app for members to book classes.",
      ),
      confirmed(
        "Cancellations",
        "Allow members to cancel in the app.",
        "Members must be able to cancel bookings in the app.",
      ),
      unclear(
        "Supported platforms",
        "Phone coverage affects the build plan.",
        "work on most phones",
        "Should we launch on both Android and iOS or start with one?",
      ),
      unclear(
        "Reminders",
        "The request is tentative.",
        "Maybe send reminders as well.",
        "Do you need reminders at launch or in a later release?",
        "Medium",
      ),
      missing(
        "Schedule source",
        "Bookings require up-to-date class availability.",
        "Is the schedule maintained in an existing system or manually?",
      ),
      missing(
        "Launch date",
        "A target date guides release planning.",
        "When should members start using the app?",
      ),
    ],
  },
  {
    name: "Business portfolio website",
    objective:
      "Showcase the architecture studio’s work to prospective clients.",
    text: "We need a portfolio website for our architecture studio to show prospective clients our work. Include a gallery of six completed projects and a contact form.\n\nSomething editorial would be nice, maybe with subtle movement. We have a logo but are still gathering the project descriptions.",
    items: [
      confirmed(
        "Project gallery",
        "Show six completed architecture projects.",
        "Include a gallery of six completed projects and a contact form.",
      ),
      confirmed(
        "Contact form",
        "Provide a form for enquiries.",
        "and a contact form.",
      ),
      unclear(
        "Visual style",
        "Editorial layouts can prioritise either images or narrative.",
        "Something editorial would be nice",
        "Do you prefer image-led galleries or written case studies?",
        "Medium",
      ),
      unclear(
        "Motion",
        "Animation is a suggestion.",
        "maybe with subtle movement",
        "Should the first release include motion or stay static?",
        "Medium",
      ),
      missing(
        "Content handoff",
        "The launch depends on finished descriptions.",
        "Who will finalise the project copy and by what date?",
      ),
      missing(
        "Enquiry routing",
        "Form submissions need a destination.",
        "Which inbox should receive enquiries?",
      ),
    ],
  },
];

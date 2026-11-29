export type Offering = { title: string; summary: string };

const OFFERINGS: Record<string, Offering[]> = {
  construction: [
    { title: "Building construction", summary: "Residential, commercial and institutional builds from groundworks to handover." },
    { title: "Civil works", summary: "Roads, drainage, foundations and site infrastructure delivered to spec." },
    { title: "Renovations", summary: "Refurbishment, extensions and fit-out for existing properties." },
    { title: "Project management", summary: "Scheduling, site supervision and coordinated delivery with your team." },
    { title: "Structural works", summary: "Concrete, steel and masonry work for durable structures." },
    { title: "Site development", summary: "Land preparation, utilities and finishing for ready-to-use sites." },
  ],
  real_estate: [
    { title: "Property sales", summary: "Guided buying and selling with local market knowledge." },
    { title: "Lettings", summary: "Tenant matching and lease support for owners and occupiers." },
    { title: "Property management", summary: "Day-to-day care of residential and commercial assets." },
    { title: "Advisory", summary: "Valuation support and practical advice before you commit." },
  ],
  restaurant: [
    { title: "Dining", summary: "A considered menu for lunch, dinner and gatherings." },
    { title: "Catering", summary: "Events and private tables arranged on request." },
    { title: "Private hire", summary: "The space for celebrations, meetings and intimate dinners." },
  ],
  hotel: [
    { title: "Rooms & stays", summary: "Comfortable rooms for business and leisure travellers." },
    { title: "Events", summary: "Meetings, receptions and small conferences." },
    { title: "Dining", summary: "In-house dining for guests and visitors." },
  ],
  school: [
    { title: "Admissions", summary: "A clear path from enquiry to enrolment." },
    { title: "Academic programmes", summary: "Structured learning with experienced teaching staff." },
    { title: "Student life", summary: "A supportive environment beyond the classroom." },
  ],
  beauty: [
    { title: "Hair", summary: "Cuts, colour and styling for everyday and occasions." },
    { title: "Treatments", summary: "Facials, nails and beauty care in a calm studio setting." },
    { title: "Bridal", summary: "Look preparation for weddings and events." },
  ],
  ecommerce: [
    { title: "Collections", summary: "Seasonal pieces selected for everyday wear." },
    { title: "New arrivals", summary: "Fresh drops added through the year." },
    { title: "Delivery", summary: "Straightforward ordering and local fulfilment." },
  ],
  professional_services: [
    { title: "Consulting", summary: "Practical advice shaped around your goals." },
    { title: "Delivery", summary: "Hands-on support from kickoff through completion." },
    { title: "Retainers", summary: "Ongoing partnership for teams that need a steady extra pair of hands." },
  ],
};

export function offeringsFor(templateKey: string): Offering[] {
  return OFFERINGS[templateKey] ?? OFFERINGS.professional_services;
}

# Ecommerce Website Redesign — Nike Runway-Inspired Experience

## Objective

Redesign my **existing ecommerce website** using the provided "Try the Look — Runway" design reference.

The attached reference specification describes a premium Nike-inspired fashion shopping experience featuring a 3D outfit carousel, interactive product pins, product selection panels, size selectors, and a styling bag.

I want to bring this complete visual experience into my existing ecommerce application.

**IMPORTANT: My existing project is built using React and Tailwind CSS. Continue using the existing technology stack. Do NOT convert the project to vanilla HTML, CSS, JavaScript, or Web Components.**

## 1. First Understand the Existing Project

Before making any changes:

1. Explore the complete existing React project structure.
2. Identify the current pages, layouts, components, routes, and reusable UI elements.
3. Understand the existing product catalog and product data structure.
4. Identify how the shopping cart, product details, size selection, authentication, checkout, and payment integrations currently work.
5. Identify the existing Tailwind configuration and global styling.
6. Understand the current state management approach and API integrations.

Do not start rewriting components before understanding the existing application.

## 2. Design Direction

Recreate the visual experience of the provided "Try the Look — Runway" reference.

The design should feel like a premium fashion ecommerce experience.

### Visual characteristics

- Minimalist, premium fashion aesthetic.
- Clean white backgrounds and generous whitespace.
- Large editorial typography.
- Full-body fashion model imagery.
- Smooth animations and transitions.
- Minimal borders and subtle dividers.
- Black primary buttons.
- Sophisticated product cards.
- Carefully balanced spacing and alignment.
- Premium desktop and mobile experiences.

Use the reference as the design direction, not as a reason to replace my existing brand identity.

Preserve my existing ecommerce branding, logo, product catalog, product names, prices, and images.

## 3. Main Experience — Interactive Runway

Create a visually impressive outfit discovery experience.

### Desktop layout

- Header/navigation at the top.
- Large runway experience on the left.
- Product information panel on the right.
- Approximately 380px wide product panel, adapting to available screen space.
- Full-height experience below the header.

### Runway carousel

Implement a 3D rotating carousel featuring fashion models wearing complete outfits.

Requirements:

- Display multiple models arranged around a 3D circular ring.
- The active model should appear prominently in the center.
- Background models should appear smaller with subtle depth blur.
- Smooth transitions when switching between looks.
- Support previous and next navigation.
- Autoplay every 5 seconds.
- Include pause/play controls.
- Include a six-position progress indicator when using the six-look reference.
- Allow users to drag or swipe to navigate.
- Pause autoplay during user interaction.
- Respect reduced-motion accessibility preferences.

Use React state and lifecycle hooks rather than vanilla JavaScript DOM manipulation.

Implement the carousel using CSS transforms, perspective, and React-driven positioning. Use Framer Motion if it is already installed or if adding it is appropriate for the project.

## 4. Interactive Product Pins

When the user selects a model, allow them to open a dedicated outfit preview.

Display numbered interactive pins over the model.

When a pin is clicked:

- Identify the associated product.
- Highlight the corresponding product.
- Display its details.
- Allow the user to navigate to the product detail page.

The product pins must be positioned relative to the model image so that they remain correctly aligned across different screen sizes.

Create smooth popup transitions.

## 5. Right-Hand Product Panel — In This Look

Create a product panel that displays all products associated with the currently selected outfit.

Each product row should contain:

- Product image.
- Product category/vendor.
- Product name.
- Product price.
- Add-to-cart button.
- Size selection.

Interactions:

- Clicking a product opens its existing product detail page.
- Clicking the plus button opens the size selector.
- Users must select a size before adding size-dependent products to the cart.
- Show an added confirmation state.
- Update the actual existing shopping cart.

The product panel must update dynamically whenever the active outfit changes.

## 6. Complete the Look

At the bottom of the product panel, create a premium bundle section.

Include:

- Complete outfit heading.
- Original combined price.
- Discounted bundle price, if supported by the existing business logic.
- Savings information.
- Add full look to bag button.

Important: Do not invent discounts or alter actual product prices. Only implement bundle discounts if supported by the existing application.

Adding a complete outfit must correctly add all selected products and variants to the existing shopping cart.

## 7. Styling Bag / Shopping Cart

Create a polished shopping bag experience consistent with the reference.

Requirements:

- Bag icon in the header.
- Dynamic item count.
- Product thumbnail.
- Product name.
- Selected size.
- Price.
- Quantity controls.
- Remove item functionality.
- Cart total.
- Checkout button.

Integrate with the existing cart implementation.

Do not create a separate local-only shopping cart if the project already has a working cart or backend cart API.

Preserve existing checkout and payment gateway integrations.

## 8. Responsive Design

The design must work exceptionally well on desktop, tablet, and mobile.

### Desktop

- 3D runway ring.
- Side-by-side runway and product panel.
- Large model imagery.
- Horizontal progress controls.

### Mobile

- Use a mobile-optimized runway presentation.
- Switch the carousel to a compact diagonal/stacked model arrangement if appropriate.
- Product panel should become a bottom sheet or docked panel.
- Product selection should use a mobile-friendly bottom sheet.
- Touch gestures should work smoothly.
- Header and shopping bag must remain accessible.
- Prevent horizontal overflow.
- Ensure buttons and touch targets are comfortable to use.

Do not simply shrink the desktop layout.

## 9. React + Tailwind Implementation Requirements

This is a strict technical requirement.

- Use the existing React application.
- Use functional React components.
- Use React hooks (`useState`, `useEffect`, `useMemo`, `useCallback`, etc.) where appropriate.
- Use Tailwind CSS for styling.
- Use the existing routing solution.
- Use the existing state management solution.
- Reuse existing components and utilities wherever possible.
- Keep components modular and maintainable.
- Use reusable components for the carousel, model, product pins, product panel, size selector, bundle section, and shopping bag.
- Keep product data separate from presentation.
- Use stable React keys.
- Clean up timers, event listeners, and observers inside effects.
- Avoid unnecessary re-renders.
- Implement accessible buttons, keyboard navigation, and ARIA attributes.

Do NOT:

- Use `document.createElement` to construct React UI.
- Use `innerHTML` or direct DOM manipulation to render components.
- Create a custom element using `customElements.define`.
- Replace React with vanilla JavaScript.
- Introduce another CSS framework.
- Duplicate existing cart or checkout logic.
- Hardcode product data throughout components.
- Remove existing routes or backend integrations.

## 10. Preserve Existing Functionality

This is one of the most important requirements.

The task is primarily a UI/UX redesign.

Preserve all existing functionality, including:

- User authentication.
- Product listing.
- Product details.
- Product search.
- Filters and sorting.
- Cart management.
- Size and variant selection.
- Checkout.
- Payment gateway.
- Backend API integrations.
- Existing database structure.
- Order management.
- Existing navigation and routes.

If the current implementation has a working feature, reuse it instead of rebuilding it.

If a feature is missing, implement it only when necessary for the new experience.

## 11. Animation and Interaction Quality

The experience should feel premium rather than like a generic ecommerce template.

Use:

- Smooth carousel transitions.
- Subtle hover effects.
- Product image transitions.
- Animated progress indicators.
- Smooth popup and bottom-sheet transitions.
- Subtle button interaction feedback.
- Elegant product panel transitions.
- Appropriate loading and success states.

Avoid excessive animations, distracting effects, or unnecessary visual clutter.

## 12. Implementation Workflow

Work in the following sequence:

**Phase 1 — Project analysis**

- Inspect the entire project.
- Understand the current architecture.
- Identify reusable components and integrations.
- Prepare an implementation plan.

**Phase 2 — Design implementation**

- Redesign the existing header.
- Implement the runway layout.
- Implement the interactive carousel.
- Implement product pins.
- Implement the product panel.
- Implement the bundle section.

**Phase 3 — Functional integration**

- Connect products to the existing catalog.
- Connect size selectors to product variants.
- Integrate the existing shopping cart.
- Integrate the existing checkout flow.

**Phase 4 — Responsive implementation**

- Optimize desktop.
- Optimize tablet.
- Implement mobile runway and bottom sheets.
- Test touch interactions.

**Phase 5 — Testing and refinement**

- Run the application.
- Check for React errors.
- Check responsive layouts.
- Test carousel interactions.
- Test product selection.
- Test adding individual products.
- Test adding a complete outfit.
- Verify that existing cart and checkout functionality still works.
- Fix all regressions.

## 13. Final Expectations

I want the final result to look like a premium fashion ecommerce platform inspired by the provided Nike Runway reference.

The result should not look like a generic ecommerce template.

Prioritize:

1. Visual quality and design accuracy.
2. Smooth and natural interactions.
3. Excellent responsive design.
4. Reusability and clean React architecture.
5. Preservation of existing ecommerce functionality.

**Start by analyzing the existing project. Then provide a concise implementation plan and proceed with the redesign. Do not replace the entire application or remove working functionality just to achieve the new design.**

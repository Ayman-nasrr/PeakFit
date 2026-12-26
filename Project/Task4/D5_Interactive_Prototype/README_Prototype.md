# PeakFit Sports — Section 4 / D5 High-Fidelity Prototype

## Included
- `index.html` — clickable responsive prototype. HTML, CSS and JavaScript are embedded in one file.
- `D5_High_Fidelity_Prototype_Export.pdf` — PDF export containing the flow overview, six desktop screens and six mobile screens.
- `D5_Desktop_Contact_Sheet.png` — overview of all six desktop screens.
- `D5_Mobile_Contact_Sheet.png` — overview of all six mobile screens.
- `D5_PDF_Contact_Sheet.png` — overview of the 13-page PDF export.
- `exports/` — twelve screen captures (six desktop and six mobile).
- `test_prototype.py` — browser flow validation.
- `export_prototype.py` and `build_pdf.py` — reproducible export scripts.

## Main clickable flow
Home → Product Listing → Product Details → Add to Cart → Shopping Cart → Checkout → Order Confirmation.

Other links allow navigation back to the catalogue, cart and home page. The quantity controls, cart counter, shipping selection and final summary update during the demo.

## Design system
The prototype follows the PeakFit D4 design decisions:
- Primary Navy: `#14283D`
- Secondary Blue: `#2F6BDE`
- Accent Lime: `#B9E36A`
- Neutral Slate: `#556273`
- Canvas: `#F5F7FA`
- Typography: Inter with sans-serif fallbacks

## Run locally
1. Extract the ZIP.
2. Open `index.html` in a modern browser (Chrome or Edge).
3. If the browser restricts local files, open a terminal in this folder and run:

   ```bash
   python -m http.server 8000
   ```

4. Visit `http://localhost:8000`.

## Prototype limitations / scope
- This is a front-end design prototype using illustrative product data. It is not connected to the project database or backend.
- The customer is shown as signed in to match the current SRS checkout precondition.
- COD is the default selection. COD payment status remains `Pending` in the confirmation screen.
- Online payment is shown as a sandbox option only. No gateway, real payment, or card data is processed.
- No live courier tracking, coupons or wishlist are included in the MVP flow, consistent with the current SRS scope.
- The order reference and product data are demonstration values.

## Validation performed
- Desktop flow passed: Home → Listing → Product → Cart → Checkout → Confirmation.
- Mobile flow passed: Home → Listing → Product → Cart → Checkout → Confirmation.
- No horizontal page overflow detected at 390 × 844 px across the six mobile screens.

## Figma sharing requirement
The PDF export and working HTML prototype are included. A real Figma document and public view link are not included in this package: the Figma account integration must be connected before a Figma file can be created and shared from this workspace. Do not treat this local HTML preview as a Figma URL.

# Monik Reede Tattoo

Publish the root files for the portfolio. The Instagram booking link stays visible until an authorized calendar returns openings. Opening the HTML locally shows sample times and sends nothing.

## Connect the artist's calendar

1. In the artist's Google account, create a standalone Apps Script project, paste Booking.gs and add Calendar API v3 under Services. Set the time zone to America/New_York. Set script property OWNER to that account's exact primary email. Keep credentials out of Git.
2. Confirm the consultation schedule with the artist. The defaults are one hour, Monday through Saturday, noon to 6 pm Eastern, with 24 hours notice and a 28-day window. Only busy events on the primary calendar block times. Include any manually booked appointments there.
3. Deploy a web app executing as the owner. Public submissions require anonymous access. Before public activation add abuse protection and review photo retention with the owner. Anyone with the endpoint could otherwise reserve available slots. Test with a dedicated account first. Set bookingURL in site.js to the deployment's /exec URL on a staging copy.
4. Test on iPhone Safari and Instagram. Submit one appointment with photos, verify the private event and the owner's email with its event link, then try the same time again. Verify a conflicting busy appointment removes a slot. Check cross-origin access and the deployed account's email quotas. Only switch production after these checks. No automatic customer emails are sent.

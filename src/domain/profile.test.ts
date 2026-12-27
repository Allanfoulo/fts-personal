import assert from "node:assert/strict";
import test from "node:test";
import { createDemo } from "../data.ts";
import { isDatabase } from "./database.ts";
import { homeGreeting, profileDetails, profileFullName } from "./profile.ts";

test("existing workspaces retain their name and new fields use the preferred greeting", () => {
  const preferences = createDemo().preferences;
  preferences.name = "Thandi Mokoena";
  delete preferences.firstName;
  assert.deepEqual(profileDetails(preferences), {
    firstName: "Thandi", lastName: "Mokoena", preferredName: "",
  });
  preferences.firstName = "Thandi";
  preferences.lastName = "Mokoena";
  preferences.preferredName = "Tee";
  assert.equal(profileFullName(preferences), "Thandi Mokoena");
  assert.equal(homeGreeting(preferences, 15), "Good afternoon, Tee");
  assert.equal(isDatabase(JSON.parse(JSON.stringify({ ...createDemo(), preferences }))), true);
});

test("a blank profile never greets the user as You", () => {
  const preferences = createDemo().preferences;
  preferences.name = "You";
  delete preferences.firstName;
  assert.equal(homeGreeting(preferences, 9), "Good morning");
  assert.equal(homeGreeting(preferences, 20), "Good evening");
});

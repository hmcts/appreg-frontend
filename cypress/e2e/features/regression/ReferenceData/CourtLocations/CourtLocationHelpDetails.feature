Feature: Court locations help details

  @regression @referenceData @courtLocations @helpDetails @ARCPOC-2006 @ARCPOC-2020
  Scenario: Expand and collapse court locations help details
    When User Signs In With Microsoft SSO As "user1"
    Then User Clicks On The Link Using Exact Text Match "Reference data"
    And User Clicks On The Link Using Exact Text Match "Court locations"
    And User Verify The Page Path Matches "^/reference-data/court-locations$"
    And User Sees Title of Page Contains "Court locations"
    And User Sees Page Heading "Court locations"
    And User Should See The Accordion "Help with court locations" Collapsed
    When User Toggles The Accordion "Help with court locations"
    Then User Should See The Accordion "Help with court locations" Expanded
    And User Should See The Text "Use this page to search for court locations by code and/or name." In The Accordion "Help with court locations"
    And User Should See The Text "Active on defaults to today. Choose another date to find court locations active on that date." In The Accordion "Help with court locations"
    And User Should See The Text "Leave Code and Name blank to find all court locations active on the selected date." In The Accordion "Help with court locations"
    And User Should See The Text "Your search and results are retained when switching between reference data tabs." In The Accordion "Help with court locations"
    And User Should See The Text "Court locations cannot be created or amended on this page." In The Accordion "Help with court locations"
    And User Takes Screenshot "HelpDetails-CourtLocations-Expanded"
    When User Toggles The Accordion "Help with court locations"
    Then User Should See The Accordion "Help with court locations" Collapsed

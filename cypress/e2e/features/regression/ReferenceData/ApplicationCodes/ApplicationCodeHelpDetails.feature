Feature: Application codes help details

  @regression @referenceData @applicationcodes @helpDetails @ARCPOC-2006 @ARCPOC-2020
  Scenario: Expand and collapse application codes help details
    When User Signs In With Microsoft SSO As "user1"
    Then User Clicks On The Link Using Exact Text Match "Reference data"
    And User Clicks On The Link Using Exact Text Match "Application codes"
    And User Verify The Page Path Matches "^/reference-data/application-codes$"
    And User Sees Title of Page Contains "Application codes"
    And User Sees Page Heading "Application codes"
    And User Should See The Accordion "Help with application codes" Collapsed
    When User Toggles The Accordion "Help with application codes"
    Then User Should See The Accordion "Help with application codes" Expanded
    And User Should See The Text "Use this page to search for application codes by code and/or title." In The Accordion "Help with application codes"
    And User Should See The Text "Select View to see an application code and its associated fees." In The Accordion "Help with application codes"
    And User Should See The Text "Active on defaults to today. Choose another date to find codes active on that date." In The Accordion "Help with application codes"
    And User Should See The Text "Leave Code and Title blank to find all application codes active on the selected date." In The Accordion "Help with application codes"
    And User Should See The Text "Application codes cannot be created or amended on this page." In The Accordion "Help with application codes"
    And User Takes Screenshot "HelpDetails-ApplicationCodes-Expanded"
    When User Toggles The Accordion "Help with application codes"
    Then User Should See The Accordion "Help with application codes" Collapsed
